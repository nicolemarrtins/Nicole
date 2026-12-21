import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { isValidISODate, isValidTime } from "@/lib/dates";
import { findDuplicate, tokens } from "@/lib/dedupe";
import { AREA_SLUGS, PRIORITIES, RECURRENCES, type Area, type AreaSlug, type Item, type Memory, type Project } from "@/lib/types";
import { heuristicExtract } from "./heuristic";
import { EMAIL_RULES, EXTRACTION_SYSTEM, extractionUserMessage } from "./prompt";
import { ExtractionSchema, PROPOSAL_TYPES, type Extraction, type Proposal, type ProposedItem } from "./schema";

export const CLAUDE_MODEL = "claude-opus-5-5";

export function claudeConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

export interface ExtractContext {
  today: string;
  timezone: string;
  areas: Area[];
  projects: Project[];
  openItems: Item[];
  memories: Memory[];
  /** "email": the text is an email from Nicole's inbox, not something she wrote. */
  source?: "capture" | "email";
}

async function claudeExtract(text: string, ctx: ExtractContext): Promise<Extraction> {
  const client = new Anthropic({ timeout: 45_000, maxRetries: 1 });
  const areaById = Object.fromEntries(ctx.areas.map((a) => [a.id, a.slug]));
  const res = await client.beta.messages.parse({
    model: CLAUDE_MODEL,
    max_tokens: 4000,
    // Capture classification is a short, well-specified task: low effort keeps it fast.
    output_config: { effort: "low", format: betaZodOutputFormat(ExtractionSchema) },
    // If a safety classifier declines, the API retries on a suitable model in the same call.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    system: ctx.source === "email" ? `${EXTRACTION_SYSTEM}\n\n${EMAIL_RULES}` : EXTRACTION_SYSTEM,
    messages: [
      {
        role: "user",
        content: extractionUserMessage({
          text,
          today: ctx.today,
          timezone: ctx.timezone,
          projects: ctx.projects.map((p) => ({ name: p.name, area: p.area_id ? areaById[p.area_id] ?? null : null })),
          openItems: ctx.openItems.slice(0, 120).map((i) => ({ title: i.title, kind: i.kind, due_date: i.due_date })),
          memories: ctx.memories.slice(0, 60).map((m) => ({ content: m.content, relevant_on: m.relevant_on })),
        }),
      },
    ],
  });
  if (res.stop_reason === "refusal") throw new Error("Claude declined to process this capture");
  if (res.stop_reason === "max_tokens") throw new Error("Claude response was cut off");
  if (!res.parsed_output) throw new Error("Claude returned no structured output");
  // Re-validate: never trust raw model output.
  return ExtractionSchema.parse(res.parsed_output);
}

/** Validate and normalise an extraction against real data. Pure; exported for tests. */
export function sanitizeExtraction(raw: Extraction, ctx: ExtractContext): Pick<Proposal, "items" | "questions"> {
  const areaSlugById = Object.fromEntries(ctx.areas.map((a) => [a.id, a.slug])) as Record<string, AreaSlug>;
  const openForDedupe = ctx.openItems.map((i) => ({ id: i.id, title: i.title, due_date: i.due_date, kind: i.kind }));

  const items: ProposedItem[] = raw.items.slice(0, 20).map((r) => {
    const type = (PROPOSAL_TYPES as readonly string[]).includes(r.type) ? r.type : "task";
    const project = r.project
      ? ctx.projects.find((p) => p.name.toLowerCase() === r.project!.trim().toLowerCase()) ?? null
      : null;
    let area = r.area && (AREA_SLUGS as readonly string[]).includes(r.area) ? r.area : null;
    if (!area && project?.area_id) area = areaSlugById[project.area_id] ?? null;

    const item: ProposedItem = {
      type,
      title: r.title.trim().slice(0, 500) || "Untitled",
      notes: r.notes?.trim() || null,
      area,
      project_id: project?.id ?? null,
      project_name: project?.name ?? null,
      due_date: isValidISODate(r.due_date) ? r.due_date : null,
      due_time: isValidTime(r.due_time) ? r.due_time : null,
      priority: (PRIORITIES as readonly string[]).includes(r.priority) ? r.priority : "medium",
      waiting_on: r.waiting_on?.trim() || null,
      promised_to: r.promised_to?.trim() || null,
      follow_up_on: isValidISODate(r.follow_up_on) ? r.follow_up_on : null,
      amount: typeof r.amount === "number" && Number.isFinite(r.amount) && Math.abs(r.amount) < 1e9 ? Math.round(r.amount * 100) / 100 : null,
      currency: r.amount !== null && r.currency && /^[A-Za-z]{3}$/.test(r.currency.trim()) ? r.currency.trim().toUpperCase() : null,
      recurrence: r.recurrence && (RECURRENCES as readonly string[]).includes(r.recurrence) ? r.recurrence : null,
      confidence: Math.max(0, Math.min(1, Number.isFinite(r.confidence) ? r.confidence : 0.5)),
      duplicate: null,
    };
    if (type !== "fact") item.duplicate = findDuplicate({ title: item.title, due_date: item.due_date, kind: type }, openForDedupe);
    return item;
  });

  // Fill a missing date from what Nicole OS already knows, rather than asking again.
  const answered = new Set<number>();
  items.forEach((it, idx) => {
    if (it.type === "fact" || it.due_date) return;
    const known = knownDateFor(it.title, ctx);
    if (known) {
      it.due_date = known.date;
      it.notes = [it.notes, `Date taken from: “${known.from}”`].filter(Boolean).join("\n");
      answered.add(idx);
    }
  });

  const questions = raw.questions
    .filter((q) => Number.isInteger(q.item_index) && q.item_index >= 0 && q.item_index < items.length)
    .filter((q) => !(q.field === "due_date" && (answered.has(q.item_index) || items[q.item_index].due_date)))
    .slice(0, 3)
    .map((q) => ({ ...q, question: q.question.trim().slice(0, 200) }));

  return { items, questions };
}

/** Look for a dated memory or item about the same subject (≥2 shared meaningful words). */
function knownDateFor(title: string, ctx: ExtractContext): { date: string; from: string } | null {
  const t = tokens(title);
  if (t.size < 1) return null;
  const candidates: { text: string; date: string | null }[] = [
    ...ctx.memories.map((m) => ({ text: m.content, date: m.relevant_on })),
    ...ctx.openItems.map((i) => ({ text: i.title, date: i.due_date })),
  ];
  for (const c of candidates) {
    if (!c.date || c.date < ctx.today) continue;
    const ct = tokens(c.text);
    let shared = 0;
    for (const w of t) if (ct.has(w)) shared++;
    // Require the subject to match, not just a verb.
    if (shared >= 2 || (shared >= 1 && t.size === 1)) return { date: c.date, from: c.text };
  }
  return null;
}

export async function extract(text: string, ctx: ExtractContext): Promise<Proposal> {
  const areaSlugById = Object.fromEntries(ctx.areas.map((a) => [a.id, a.slug])) as Record<string, AreaSlug>;
  let raw: Extraction;
  let engine: Proposal["engine"] = "rules";
  let notice: string | null = null;

  if (claudeConfigured()) {
    try {
      raw = await claudeExtract(text, ctx);
      engine = "claude";
    } catch (e) {
      console.error("Claude extraction failed, falling back to rules:", e);
      notice = "Claude was unavailable, so this was structured by the built-in rules. Check the details.";
      raw = heuristicExtract(text, ctx.today, ctx.projects, areaSlugById);
    }
  } else {
    raw = heuristicExtract(text, ctx.today, ctx.projects, areaSlugById);
  }

  return { engine, notice, ...sanitizeExtraction(raw, ctx) };
}
