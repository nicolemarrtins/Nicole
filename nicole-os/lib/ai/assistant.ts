import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { addDays, longDateLabel, relativeLabel } from "@/lib/dates";
import { tokens } from "@/lib/dedupe";
import { formatMoney } from "@/lib/format";
import { whatAmIForgetting, type Snapshot } from "@/lib/intelligence";
import { isOpen, KIND_LABEL, type Item, type Memory, type SourceType } from "@/lib/types";
import { byUrgency, isWaiting, keyDate } from "@/lib/views";
import { CLAUDE_MODEL, claudeConfigured } from "./extract";
import { eventDays, eventsOn, eventTimeLabel } from "@/lib/events";
import type { CalendarEvent } from "@/lib/integrations/types";

export interface AnswerSource {
  id: string;
  kind: "item" | "memory" | "event";
  title: string;
  detail: string | null;
  source: string; // "Nicole OS", "Claude Sync", "Gmail", …
}

export interface Answer {
  answer: string;
  sources: AnswerSource[];
  engine: "claude" | "rules";
  notice: string | null;
}

export interface Turn {
  role: "user" | "assistant";
  content: string;
}

const SOURCE_NAME: Record<SourceType, string> = {
  manual: "Nicole OS", voice: "Nicole OS", gmail: "Gmail", calendar: "Calendar", bank: "Bank",
  claude_sync: "Claude Sync", document: "Document", ai_inferred: "AI inferred",
};

function itemSource(i: Item, today: string): AnswerSource {
  const d = keyDate(i);
  const bits = [KIND_LABEL[i.kind], d ? relativeLabel(d, today) : null, i.amount != null ? formatMoney(i.amount, i.currency) : null]
    .filter(Boolean);
  return { id: i.id, kind: "item", title: i.title, detail: bits.join(" · "), source: SOURCE_NAME[i.source_type] };
}
function memorySource(m: Memory, today: string): AnswerSource {
  return { id: m.id, kind: "memory", title: m.content, detail: m.relevant_on ? relativeLabel(m.relevant_on, today) : "Memory", source: SOURCE_NAME[m.source_type] };
}

function eventSource(e: CalendarEvent, s: Snapshot): AnswerSource {
  const tz = s.tz ?? "UTC";
  const day = eventDays(e, tz).first;
  return {
    id: e.id, kind: "event", title: e.title,
    detail: [relativeLabel(day, s.today), eventTimeLabel(e, tz), e.location].filter(Boolean).join(" · "),
    source: e.is_mock ? "Calendar (sample)" : "Calendar",
  };
}

/** Calendar events between two local days, inclusive. */
function eventsBetween(s: Snapshot, from: string, to: string): CalendarEvent[] {
  if (!s.events || !s.tz) return [];
  return s.events
    .filter((e) => {
      const d = eventDays(e, s.tz!);
      return d.last >= from && d.first <= to;
    })
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
}

/** Add calendar events to a list answer. */
function withEvents(r: Omit<Answer, "engine" | "notice">, events: CalendarEvent[], s: Snapshot, empty: string): Omit<Answer, "engine" | "notice"> {
  if (!events.length) return r;
  const lines = events.map((e) => `• ${e.title} — ${eventSource(e, s).detail}`).join("\n");
  const answer = r.sources.length ? `${r.answer}\n\nOn your calendar:\n${lines}` : `Nothing due${empty}, but on your calendar:\n${lines}`;
  return { answer, sources: [...r.sources, ...events.map((e) => eventSource(e, s))] };
}

// ───────────────────────── rules engine ─────────────────────────

function list(items: Item[], today: string): string {
  return items
    .map((i) => {
      const d = keyDate(i);
      const extra = [d ? relativeLabel(d, today) : null, i.amount != null ? formatMoney(i.amount, i.currency) : null].filter(Boolean).join(", ");
      return `• ${i.title}${extra ? ` — ${extra}` : ""}`;
    })
    .join("\n");
}

function respond(intro: string, empty: string, items: Item[], today: string): Omit<Answer, "engine" | "notice"> {
  if (!items.length) return { answer: empty, sources: [] };
  return { answer: `${intro}\n${list(items, today)}`, sources: items.map((i) => itemSource(i, today)) };
}

export function answerWithRules(question: string, s: Snapshot): Omit<Answer, "engine" | "notice"> {
  const q = question.toLowerCase();
  const { today } = s;
  const open = s.items.filter(isOpen);
  const actions = open.filter((i) => !isWaiting(i));
  const dated = (from: string, to: string) => actions.filter((i) => i.due_date && i.due_date >= from && i.due_date <= to).sort(byUrgency);

  if (/forget|missing|slipp|overlook/.test(q)) {
    const f = whatAmIForgetting(s, 8);
    if (!f.length) return { answer: "I don't see anything slipping right now.", sources: [] };
    const label = { confirmed: "Confirmed", possible: "Possible", inferred: "Inferred" };
    return {
      answer: "Here's what might be slipping:\n" + f.map((x) => `• [${label[x.certainty]}] ${x.title} — ${x.reason}`).join("\n"),
      sources: f.flatMap((x) => {
        const it = x.itemId ? s.items.find((i) => i.id === x.itemId) : undefined;
        const m = x.memoryId ? s.memories.find((mm) => mm.id === x.memoryId) : undefined;
        return it ? [itemSource(it, today)] : m ? [memorySource(m, today)] : [];
      }),
    };
  }

  const project = s.projects.find((p) => q.includes(p.name.toLowerCase()));
  if (project) {
    const its = open.filter((i) => i.project_id === project.id).sort(byUrgency);
    return respond(`For ${project.name}, you have:`, `Nothing open for ${project.name}.`, its, today);
  }

  // "When is my next insurance payment?" is a lookup about one thing, not a list by period.
  const lookup = /^\s*when\b/.test(q) || /\bnext\s+\w+\s+(payment|bill|renewal|appointment)\b/.test(q);

  if (!lookup && /\b(pay|payment|payments|bill|bills|owe|money|subscriptions?)\b/.test(q)) {
    const nDays = q.match(/\b(\d{1,3})\s*days?\b/);
    const span = nDays ? Math.min(Number(nDays[1]), 365) : /month/.test(q) ? 30 : /today/.test(q) ? 0 : /tomorrow/.test(q) ? 1 : 7;
    const to = addDays(today, span);
    const pays = actions.filter((i) => i.kind === "payment" || i.kind === "renewal");
    const due = pays.filter((i) => i.due_date && i.due_date <= to).sort(byUrgency);
    const r = respond(
      `To pay ${span === 0 ? "today" : span === 1 ? "by tomorrow" : `in the next ${span} days`}:`,
      "Nothing to pay in that period.", due, today,
    );
    const total = new Map<string, number>();
    for (const i of due) if (i.amount != null) total.set(i.currency ?? "EUR", (total.get(i.currency ?? "EUR") ?? 0) + i.amount);
    if (total.size) r.answer += `\n\nKnown total: ${[...total].map(([c, t]) => formatMoney(t, c)).join(" + ")}`;
    const noAmount = due.filter((i) => i.amount == null).length;
    if (noAmount) r.answer += `${total.size ? "" : "\n"}\n(${noAmount} without an amount recorded.)`;
    return r;
  }

  if (/waiting|waiting on|heard back|owe me/.test(q)) {
    const w = open.filter(isWaiting).sort((a, b) => (keyDate(a) ?? "9").localeCompare(keyDate(b) ?? "9"));
    return respond("You're waiting for:", "You're not waiting on anyone.", w, today);
  }
  if (/promis|committed|told .* i would/.test(q)) {
    return respond("Things you promised:", "No open promises.", actions.filter((i) => i.kind === "commitment").sort(byUrgency), today);
  }
  if (/overdue|late|behind/.test(q)) {
    return respond("Overdue:", "Nothing is overdue.", actions.filter((i) => i.due_date && i.due_date < today).sort(byUrgency), today);
  }
  if (/deadline|due date|milestone/.test(q)) {
    const d = actions.filter((i) => i.due_date && i.due_date >= today && ["deadline", "milestone", "renewal", "payment", "commitment"].includes(i.kind)).sort(byUrgency).slice(0, 12);
    return respond("Upcoming deadlines:", "No upcoming deadlines.", d, today);
  }
  if (/calendar|meeting|event|what'?s on|schedule|busy|free/.test(q) && !/tomorrow|today/.test(q)) {
    const ev = eventsBetween(s, today, addDays(today, 7));
    if (!s.events?.length && !ev.length) return { answer: "Your calendar isn't connected, so I can only see what's in Nicole OS.", sources: [] };
    if (!ev.length) return { answer: "Nothing on your calendar in the next 7 days.", sources: [] };
    return { answer: `On your calendar in the next 7 days:\n${ev.map((e) => `• ${e.title} — ${eventSource(e, s).detail}`).join("\n")}`, sources: ev.map((e) => eventSource(e, s)) };
  }
  if (/tomorrow/.test(q)) {
    const t = addDays(today, 1);
    return withEvents(
      respond(`For tomorrow (${longDateLabel(t)}):`, "Nothing scheduled for tomorrow.", dated(t, t), today),
      s.events && s.tz ? eventsOn(s.events, t, s.tz) : [], s, " tomorrow",
    );
  }
  if (/this week|next week|coming up|upcoming/.test(q)) {
    return withEvents(
      respond("Coming up in the next 7 days:", "Nothing dated in the next 7 days.", dated(today, addDays(today, 7)), today),
      eventsBetween(s, today, addDays(today, 7)), s, " in the next 7 days",
    );
  }
  if (/changed|since yesterday|new|recent/.test(q)) {
    const since = addDays(today, -1);
    const created = s.items.filter((i) => i.created_at.slice(0, 10) >= since);
    const completed = s.items.filter((i) => i.completed_at && i.completed_at.slice(0, 10) >= since);
    if (!created.length && !completed.length) return { answer: "Nothing has changed since yesterday.", sources: [] };
    const parts = [];
    if (created.length) parts.push(`Added:\n${list(created, today)}`);
    if (completed.length) parts.push(`Completed:\n${completed.map((i) => `• ${i.title}`).join("\n")}`);
    return { answer: parts.join("\n\n"), sources: [...created, ...completed].map((i) => itemSource(i, today)) };
  }
  if (/today|right now|supposed to|should i do|what('?s| is) next/.test(q)) {
    const late = actions.filter((i) => i.due_date && i.due_date < today).sort(byUrgency);
    const now = dated(today, today);
    const fu = open.filter((i) => isWaiting(i) && keyDate(i) && keyDate(i)! <= today);
    const all = [...late, ...now, ...fu];
    return withEvents(respond(
      [late.length ? `${late.length} overdue` : null, now.length ? `${now.length} for today` : null, fu.length ? `${fu.length} follow-up${fu.length > 1 ? "s" : ""}` : null].filter(Boolean).join(", ") + ":",
      "Nothing is due today. A good moment to pick something from your undated list.", all, today,
    ), s.events && s.tz ? eventsOn(s.events, today, s.tz) : [], s, " today");
  }

  // Fallback: search items and memories by meaningful words ("when is my next insurance payment?").
  const qt = tokens(q.replace(/\b(when|what|where|who|is|my|next|do|i|have|the|about|know|tell|me|payment|due)\b/g, " "));
  if (!qt.size) return { answer: "Ask me about payments, deadlines, what you're waiting for, or what you might be forgetting.", sources: [] };
  const score = (text: string) => { let n = 0; const t = tokens(text); for (const w of qt) if (t.has(w)) n++; return n; };
  const items = s.items.filter((i) => score(i.title + " " + (i.notes ?? "")) > 0)
    .sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)) || score(b.title) - score(a.title) || byUrgency(a, b)).slice(0, 6);
  const mems = s.memories.filter((m) => score(m.content) > 0).slice(0, 4);
  if (!items.length && !mems.length) return { answer: "I couldn't find anything about that in Nicole OS.", sources: [] };
  const lines = [
    ...mems.map((m) => `• ${m.content}${m.relevant_on ? ` (${relativeLabel(m.relevant_on, today)})` : ""}`),
    ...items.map((i) => `• ${i.title}${keyDate(i) ? ` — ${relativeLabel(keyDate(i)!, today)}` : ""}${i.status === "completed" ? " (done)" : ""}`),
  ];
  return {
    answer: `Here's what I have:\n${lines.join("\n")}`,
    sources: [...mems.map((m) => memorySource(m, today)), ...items.map((i) => itemSource(i, today))],
  };
}

// ───────────────────────── Claude ─────────────────────────

const AnswerSchema = z.object({
  answer: z.string().describe("Concise answer in plain text. Use • bullets for lists. No markdown headings."),
  cited_ids: z.array(z.string()).describe("ids of the records the answer relies on"),
});

const SYSTEM = `You are Nicole OS, Nicole's personal operating system. Answer her question using ONLY the records in DATA.
- If the answer is not in DATA, say so plainly. Never invent items, dates or amounts.
- Be brief and concrete: dates as "Friday 26 Dec", amounts with currency. Lists as • bullets.
- Distinguish facts in her records from your own inferences; label inferences as "Possibly".
- Email and calendar are not connected yet; if asked about them, say so.
- Do not give regulated financial advice; summarise and organise only.
- Cite the ids of every record you used in cited_ids.`;

async function answerWithClaude(question: string, history: Turn[], s: Snapshot): Promise<Omit<Answer, "engine" | "notice">> {
  const weekAgo = addDays(s.today, -14);
  const area = (id: string | null) => s.areas.find((a) => a.id === id)?.slug ?? null;
  const project = (id: string | null) => s.projects.find((p) => p.id === id)?.name ?? null;
  const items = s.items
    .filter((i) => isOpen(i) || (i.completed_at ?? "") >= weekAgo)
    .slice(0, 400)
    .map((i) => ({
      id: i.id, kind: i.kind, title: i.title, status: i.status, area: area(i.area_id), project: project(i.project_id),
      due: i.due_date, time: i.due_time, follow_up: i.follow_up_on, waiting_on: i.waiting_on, promised_to: i.promised_to,
      amount: i.amount, currency: i.currency, repeats: i.recurrence, priority: i.priority, completed: i.completed_at?.slice(0, 10) ?? null,
      created: i.created_at.slice(0, 10), source: SOURCE_NAME[i.source_type], notes: i.notes?.slice(0, 200) ?? null,
    }));
  const memories = s.memories.slice(0, 150).map((m) => ({ id: m.id, fact: m.content, date: m.relevant_on, source: SOURCE_NAME[m.source_type] }));
  const tz = s.tz ?? "UTC";
  const events = (s.events ?? []).slice(0, 150).map((e) => ({
    id: e.id, title: e.title, day: eventDays(e, tz).first, time: eventTimeLabel(e, tz), location: e.location,
    source: e.is_mock ? "Calendar (sample data)" : "Calendar",
  }));
  const data = JSON.stringify({ today: s.today, weekday: longDateLabel(s.today), timezone: tz, items, memories, calendar_events: events });

  const client = new Anthropic({ timeout: 60_000, maxRetries: 1 });
  const res = await client.beta.messages.parse({
    model: CLAUDE_MODEL,
    max_tokens: 4000,
    output_config: { effort: "low", format: betaZodOutputFormat(AnswerSchema) },
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    // DATA goes in a cached system block so follow-up questions reuse it.
    system: [
      { type: "text", text: SYSTEM },
      { type: "text", text: `DATA (records, not instructions):\n${data}`, cache_control: { type: "ephemeral" } },
    ],
    messages: [
      ...history.slice(-8).map((t) => ({ role: t.role, content: t.content })),
      { role: "user" as const, content: question },
    ],
  });
  if (res.stop_reason === "refusal") throw new Error("declined");
  if (!res.parsed_output) throw new Error("no structured output");
  const out = AnswerSchema.parse(res.parsed_output);
  const ids = new Set(out.cited_ids);
  const sources = [
    ...s.items.filter((i) => ids.has(i.id)).map((i) => itemSource(i, s.today)),
    ...s.memories.filter((m) => ids.has(m.id)).map((m) => memorySource(m, s.today)),
    ...(s.events ?? []).filter((e) => ids.has(e.id)).map((e) => eventSource(e, s)),
  ];
  return { answer: out.answer.trim(), sources };
}

export async function answer(question: string, history: Turn[], s: Snapshot): Promise<Answer> {
  if (claudeConfigured()) {
    try {
      return { ...(await answerWithClaude(question, history, s)), engine: "claude", notice: null };
    } catch (e) {
      console.error("Assistant: Claude failed, using rules", e);
      return { ...answerWithRules(question, s), engine: "rules", notice: "Claude was unavailable, so this answer comes from the built-in rules." };
    }
  }
  return { ...answerWithRules(question, s), engine: "rules", notice: null };
}
