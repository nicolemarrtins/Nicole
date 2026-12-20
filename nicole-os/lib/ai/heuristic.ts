import type { AreaSlug, Priority, Project } from "@/lib/types";
import { parseDate } from "./dateparse";
import { parseAmount, parseRecurrence } from "./money";
import type { Extraction, ProposalType } from "./schema";

/**
 * Rule-based extraction. Used when Claude is not configured or fails, so
 * capture keeps working offline from AI. Deliberately conservative: it asks
 * rather than guesses, and never reports confidence above 0.85.
 */

const AREA_KEYWORDS: Record<AreaSlug, RegExp> = {
  pets: /\b(dog|dogs|puppy|cat|cats|kitten|vet|vets|grooming|groomer|kibble|flea|worming|leash|litter)\b/,
  money: /\b(pay|paid|payment|bill|bills|mortgage|loan|credit card|bank|subscription|invoice|salary|savings|debt|refund|transfer|rent|budget|tax return)\b/,
  admin: /\b(irs|tax|taxes|government|passport|visa|id card|licen[cs]e|contract|form|forms|paperwork|notary|renew|renewal|insurance|policy|registration|certificate|appointment at|embassy|council)\b/,
  home: /\b(apartment|flat|house|plumber|electrician|repair|fix the|furniture|sofa|kitchen|bathroom|landlord|cleaning|cleaner|utilities|electricity|internet|wifi|boiler|heating|laundry|groceries)\b/,
  work: /\b(meeting|stakeholder|stakeholders|test cases|deck|slides|client|colleague|manager|boss|team|presentation|deliverable|nominations|workshop|okr|roadmap|sprint|office|teams call|1:1)\b/,
  personal: /\b(birthday|mom|mum|mother|dad|father|sister|brother|friend|friends|family|gift|present|dinner with|wedding|party|grandma|grandpa|aunt|uncle|cousin|baby shower)\b/,
  self: /\b(gym|workout|yoga|pilates|haircut|hairdresser|nails|dentist|doctor|therapy|therapist|course|learn|reading|skincare|run|running|massage|facial|physio|eye test)\b/,
  projects: /\b(side project|my project|portfolio)\b/,
};

const LEAD_INS = [
  /^(?:please\s+)?remind me (?:to|that i need to|that i have to|that i should)\s+/,
  /^(?:please\s+)?remind me\s+/,
  /^(?:i\s+)?(?:really\s+)?(?:need|have|got) to\s+/,
  /^i(?:'ve| have) got to\s+/,
  /^i\s+(?:must|should|want to|gotta)\s+/,
  /^(?:don'?t|do not) forget (?:to\s+)?/,
  /^remember to\s+/,
  /^must\s+/,
  /^todo:?\s+/,
  /^task:?\s+/,
];

const FACT_LEAD_INS = [
  /^(?:please\s+)?remember that\s+/,
  /^(?:note|fyi|for reference|good to know|just so i know|keep in mind)(?: that)?:?\s+/,
  /^i think (?:that\s+)?/,
];

const capitalise = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : s);

function clean(s: string): string {
  return s
    .replace(/\s{2,}/g, " ")
    .replace(/\s+([,.!?])/g, "$1")
    .replace(/^[\s,.;:-]+|[\s,.;:!?-]+$/g, "")
    .replace(/\b(?:on|by|at|for|in|before|until|due)$/i, "")
    .trim();
}

function stripPhrases(text: string, phrases: string[]): string {
  let out = text;
  for (const p of phrases) {
    const i = out.toLowerCase().indexOf(p);
    if (i >= 0) out = out.slice(0, i) + " " + out.slice(i + p.length);
  }
  return out;
}

function detectArea(lower: string, projectArea: AreaSlug | null): { area: AreaSlug | null; hit: boolean } {
  if (projectArea) return { area: projectArea, hit: true };
  // Order matters: more specific first.
  const order: AreaSlug[] = ["pets", "work", "personal", "self", "home", "money", "admin", "projects"];
  // A payment about insurance/mortgage is Money; a renewal of a policy is Admin.
  if (/\b(pay|payment|bill|installment|instalment)\b/.test(lower) && AREA_KEYWORDS.money.test(lower)) {
    if (!AREA_KEYWORDS.pets.test(lower)) return { area: "money", hit: true };
  }
  for (const a of order) if (AREA_KEYWORDS[a].test(lower)) return { area: a, hit: true };
  return { area: null, hit: false };
}

function detectKind(lower: string): { type: ProposalType; hit: boolean } {
  if (/\b(waiting (?:for|on)|still waiting|haven'?t (?:heard|received)|expecting .+ from)\b/.test(lower))
    return { type: "waiting", hit: true };
  if (/\b(i promised|promised to|told .+ i(?:'d| would))\b/.test(lower)) return { type: "commitment", hit: true };
  if (/\b(follow up|follow-up|chase|check back|check in with)\b/.test(lower)) return { type: "follow_up", hit: true };
  if (/\b(pay|payment|bill is due|installment|instalment|invoice)\b/.test(lower)) return { type: "payment", hit: true };
  if (/\b(renew|renewal|expires?|expiry|expiring)\b/.test(lower)) return { type: "renewal", hit: true };
  if (/^(?:buy|order|purchase|pick up|get (?:a|an|some|the|more))\b|\b(?:birthday |christmas |wedding )?(?:present|gift)s? for\b|\bbuy\b/.test(lower))
    return { type: "purchase", hit: true };
  if (/\b(deadline|due by|submit by|submission)\b/.test(lower)) return { type: "deadline", hit: true };
  if (/\b(appointment|dentist at|doctor at|consultation at)\b/.test(lower) && /\d/.test(lower))
    return { type: "appointment", hit: true };
  if (/\bmilestone\b/.test(lower)) return { type: "milestone", hit: true };
  if (/\b(risk|might fail|could block)\b/.test(lower)) return { type: "risk", hit: true };
  if (/\b(decided|decision)\b/.test(lower)) return { type: "decision", hit: true };
  return { type: "task", hit: false };
}

const VAGUE_OBJECTS: { re: RegExp; qualifiers: RegExp; question: string }[] = [
  {
    re: /\b(?:my|the|an?)\s+insurance\b/,
    qualifiers: /\b(car|home|apartment|flat|house|health|medical|pet|dog|life|travel|contents|dental|renters?)\s+insurance\b/,
    question: "Which insurance?",
  },
  {
    re: /\b(?:my|the|a)\s+(?:bill)\b/,
    qualifiers: /\b(electricity|water|gas|phone|internet|credit card|council|tax)\s+bill\b/,
    question: "Which bill?",
  },
  {
    re: /\b(?:my|the|a)\s+subscription\b/,
    qualifiers: /\b\w+\s+subscription\b(?<!\b(?:my|the|a)\s+subscription)/,
    question: "Which subscription?",
  },
];

export function heuristicExtract(
  text: string,
  today: string,
  projects: Pick<Project, "id" | "name" | "area_id">[],
  areaSlugById: Record<string, AreaSlug>,
): Extraction {
  const lines = text
    .split(/\n+|(?:^|\s)[•\-*]\s+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const items: Extraction["items"] = [];
  const questions: Extraction["questions"] = [];

  for (const line of lines) {
    let body = line.replace(/[.!]+$/, "").trim();
    let lower = body.toLowerCase();

    // ── fact or action? ──
    let isFact = false;
    for (const re of FACT_LEAD_INS) {
      if (re.test(lower)) {
        isFact = true;
        body = body.replace(new RegExp(re.source, "i"), "");
        lower = body.toLowerCase();
        break;
      }
    }
    // Facts phrased as statements, e.g. "my mortgage rate changes next year".
    if (!isFact && /^my\s+.+\b(is|are|ends?|changes?|starts?|was|costs?)\b/.test(lower) && !/\b(expires?|renew|due)\b/.test(lower))
      isFact = true;

    for (const re of LEAD_INS) {
      if (re.test(lower)) {
        body = body.replace(new RegExp(re.source, "i"), "");
        lower = body.toLowerCase();
        break;
      }
    }

    const project = projects.find((p) => p.name.length > 2 && lower.includes(p.name.toLowerCase())) ?? null;
    const projectArea = project?.area_id ? areaSlugById[project.area_id] ?? null : null;
    const area = detectArea(lower, projectArea);
    const kind = isFact ? { type: "fact" as const, hit: true } : detectKind(lower);
    // A promise to a person with no other signal belongs to Personal.
    if (kind.type === "commitment" && !area.area) Object.assign(area, { area: "personal", hit: true });
    const money = isFact ? null : parseAmount(body);
    const repeat = isFact ? null : parseRecurrence(body);
    // Amount phrases ("€12.99") must not be read as times or dates.
    const when = parseDate(money ? stripPhrases(body, [money.matched]) : body, today);
    if (money && repeat && kind.type === "task") Object.assign(kind, { type: "payment", hit: true });
    // A payment with no other area signal belongs to Money.
    if (!area.area && (kind.type === "payment" || (money && kind.type !== "fact"))) Object.assign(area, { area: "money", hit: true });
    if (money && kind.type === "task" && /\b(owe|costs?|fee|subscription|rent)\b/.test(lower))
      Object.assign(kind, { type: "payment", hit: true });

    // ── title ──
    let title = body;
    let waiting_on: string | null = null;
    let promised_to: string | null = null;

    if (kind.type === "waiting") {
      const m = body.match(/waiting (?:for|on)\s+(?:the\s+)?(.+)/i);
      if (m) {
        // "<who> to/for/about <what>" — who is everything before the first connector.
        const [who, what] = m[1].split(/\s+(?:to|for|about|re)\s+/i, 2);
        waiting_on = capitalise(who.trim());
        title = what ? `${waiting_on} — ${what}` : waiting_on;
      }
    } else if (kind.type === "commitment") {
      const m = body.match(/promised\s+([A-Z][\w'-]*)\s+(?:i(?:'d| would)|to)\s+(.*)/i);
      if (m) {
        promised_to = capitalise(m[1]);
        title = m[2].replace(/\bher\b|\bhim\b|\bthem\b/i, promised_to);
        if (!new RegExp(`\\b${promised_to}\\b`, "i").test(title)) title = `${title} for ${promised_to}`;
      }
    }

    if (!isFact) title = stripPhrases(title, [...when.matched, ...(money ? [money.matched] : []), ...(repeat ? [repeat.matched] : [])]);
    // "…, follow up Monday" is scheduling, not part of the title.
    title = title.replace(/(?:,|\band\b)?\s*(?:follow[- ]up|chase(?: them)?)\s*[,.]?\s*$/i, "");
    title = capitalise(clean(title.replace(/^i\s+/i, "")));
    if (!title) title = capitalise(clean(line));

    // ── priority ──
    let priority: Priority = "medium";
    if (/\b(urgent|asap|critical|important|!!)\b/.test(line.toLowerCase())) priority = "high";
    else if (when.date === today && kind.type !== "fact") priority = "high";
    else if (/\b(someday|whenever|no rush|eventually)\b/.test(lower)) priority = "low";

    // ── confidence ──
    let confidence = 0.55 + (kind.hit ? 0.15 : 0) + (area.hit ? 0.1 : 0) + (when.date ? 0.05 : 0);
    if (when.ambiguous) confidence -= 0.1;
    confidence = Math.min(0.85, Math.round(confidence * 100) / 100);

    const index = items.length;
    items.push({
      type: kind.type,
      title,
      notes: when.approximate && kind.type === "fact" ? `Approximate date: ${when.approximate}` : null,
      area: area.area,
      project: project?.name ?? null,
      due_date: kind.type === "fact" ? when.date ?? (when.approximate ? approxToDate(when.approximate) : null) : when.date,
      due_time: kind.type === "fact" ? null : when.time,
      priority,
      waiting_on,
      promised_to,
      follow_up_on: kind.type === "waiting" ? when.date : null,
      amount: money?.amount ?? null,
      currency: money?.currency ?? null,
      recurrence: repeat?.recurrence ?? null,
      confidence,
    });

    // ── questions, only where the answer matters ──
    if (kind.type !== "fact") {
      for (const v of VAGUE_OBJECTS) {
        if (v.re.test(lower) && !v.qualifiers.test(lower)) {
          questions.push({ item_index: index, field: "title", question: v.question });
          break;
        }
      }
      if (when.ambiguous) {
        questions.push({ item_index: index, field: "due_date", question: `"${when.matched.at(-1)}" — which day exactly?` });
      } else if (!when.date && ["renewal", "payment", "deadline"].includes(kind.type)) {
        questions.push({ item_index: index, field: "due_date", question: "When is it due?" });
      }
    }
  }

  return { items, questions };
}

function approxToDate(a: string): string | null {
  if (/^\d{4}-\d{2}$/.test(a)) return `${a}-01`;
  if (/^\d{4}$/.test(a)) return `${a}-01-01`;
  return null;
}
