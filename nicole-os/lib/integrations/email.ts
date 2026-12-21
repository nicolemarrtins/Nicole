import { claudeConfigured, extract } from "@/lib/ai/extract";
import { parseDate } from "@/lib/ai/dateparse";
import type { Proposal } from "@/lib/ai/schema";
import type { Store } from "@/lib/store";
import type { EmailMessage } from "./google";

/**
 * Gmail → proposals. Never creates items: an actionable email becomes a capture with a
 * proposal, which waits in the review inbox until Nicole accepts or discards it.
 * Non-actionable email is recorded as "skipped" with metadata only; its body isn't kept.
 */

const ACTION_WORDS =
  /\b(invoice|bill|payment (?:is )?due|amount due|due (?:on|by|date)|direct debit|overdue|outstanding|statement is ready|renew(?:al|s)?|expir(?:es|y|ing)|appointment|booking|booked|reservation|check-?in|confirm your|please (?:reply|respond|confirm|send|sign|complete|review|let me know)|action required|deadline|reminder|rsvp|interview|meeting (?:on|at)|collect(?:ion)?|ready for pick-?up|delivery (?:on|scheduled)|parcel|sign (?:the|this)|signature|form|tax|insurance|policy|subscription|can you|could you|would you)\b/i;

const NOISE =
  /\b(newsletter|unsubscribe from this|% off|sale ends|limited time|webinar|new sign-?in|security alert|verification code|one-time (?:code|password)|password reset|your receipt|order confirmed|has shipped|thanks for your (?:order|purchase)|welcome to)\b/i;

/** Cheap first pass: does this email plausibly ask Nicole for something? */
export function looksActionable(m: Pick<EmailMessage, "subject" | "text">): boolean {
  const head = `${m.subject}\n${m.text.slice(0, 1200)}`;
  if (NOISE.test(m.subject) && !/\b(due|overdue|renew|expir)/i.test(head)) return false;
  return ACTION_WORDS.test(head);
}

const sentences = (text: string) => text.replace(/\s+/g, " ").split(/(?<=[.!?])\s+/).filter((x) => x.length < 220);

export function senderName(from: string): string {
  const m = from.match(/^\s*"?([^"<]+?)"?\s*<[^>]+>/);
  return (m ? m[1] : from.replace(/<.*>/, "")).trim() || from;
}

/**
 * What the rules engine reads: one line made of the subject, the sentence that carries a date
 * and the one that carries an amount — enough to structure, short enough not to confuse it.
 */
export function rulesText(m: EmailMessage): string {
  const all = sentences(m.text);
  const dated = all.find((x) => /\b(due|by|before|on|renews?|expir\w*|booked for|until)\b/i.test(x) && /\d|tomorrow|today|monday|tuesday|wednesday|thursday|friday|saturday|sunday/i.test(x) && !/[€$£]\s?\d/.test(x));
  const money = all.find((x) => /[€$£]\s?\d|\d\s?(eur|euro)/i.test(x));
  const ask = !dated && !money ? all.find((x) => /\b(could|can|would) you|please\b/i.test(x)) : undefined;
  const parts = [m.subject.replace(/^(re|fwd?|fw):\s*/i, ""), money, dated, ask].filter(Boolean) as string[];
  return [...new Set(parts)].join(". ").replace(/\.\.+/g, ".").replace(/\s+/g, " ").trim().slice(0, 400);
}

const cleanSubject = (subject: string) =>
  subject.replace(/^(re|fwd?|fw):\s*/i, "").replace(/^your\s+/i, "").replace(/\s+(is ready|soon)$/i, "").trim();

/**
 * Rules mode only: the rules engine reads email text well enough for type, date and amount,
 * but its titles would be the email's own words. Write them from Nicole's side instead.
 * (Claude writes its own titles.)
 */
export function retitleForEmail(p: Proposal, m: EmailMessage, today: string): Proposal {
  const who = senderName(m.from);
  const first = who.split(/\s+/)[0];
  const subject = cleanSubject(m.subject);
  const items = p.items.slice(0, 1).map((it) => {
    const asks = /\b(could|can|would) you|please (reply|respond|confirm|let me know)|let me know\b/i.test(m.text);
    let title: string;
    let due = it.due_date;
    if (it.type === "payment") title = /bill|invoice|statement/i.test(m.subject) ? `Pay ${who} bill` : `Pay ${who}: ${subject}`;
    else if (it.type === "renewal") title = `${subject.charAt(0).toUpperCase()}${subject.slice(1)} (${who})`;
    else if (it.type === "appointment") title = `${/dent/i.test(m.text) ? "Dentist" : "Appointment"} at ${who}`;
    else if (asks) {
      title = `Reply to ${first} — ${subject}`;
      // "Let me know by Thursday": the reply is due Thursday, not on the day being discussed.
      const by = m.text.match(/\bby ((?:next )?\w+(?: \d{1,2})?)/i);
      const d = by ? parseDate(by[1], today) : null;
      if (d?.date) due = d.date;
    } else title = `${subject.charAt(0).toUpperCase()}${subject.slice(1)} (${who})`;
    return { ...it, title: title.replace(/\?\s*$/, "").slice(0, 120), due_date: due, notes: `Email from ${who}: ${m.subject}`.slice(0, 300) };
  });
  return { ...p, items };
}

/** What Claude reads: headers + body, trimmed. */
export function claudeText(m: EmailMessage): string {
  return `From: ${m.from}\nSubject: ${m.subject}\nDate: ${m.date ?? "unknown"}\n\n${m.text.slice(0, 4000)}`;
}

/** What is kept on the capture, so Nicole can see where a suggestion came from. */
export function captureText(m: EmailMessage): string {
  return `Email from ${senderName(m.from)}: ${m.subject}\n\n${m.text.replace(/\s+/g, " ").trim().slice(0, 600)}`;
}

export interface EmailSyncResult {
  looked: number;
  proposed: number;
  skipped: number;
}

export async function processEmails(
  store: Store,
  messages: EmailMessage[],
  when: { today: string; tz: string },
  opts: { mock: boolean },
): Promise<EmailSyncResult> {
  const known = await store.knownEmailIds(messages.map((m) => m.id));
  // Also anything Nicole already saw as a suggestion (kept as a capture even after a disconnect),
  // so reconnecting never re-proposes what she accepted or ignored.
  for (const c of await store.listCaptures({ limit: 500 })) {
    if (c.source_type === "gmail" && c.source_ref?.startsWith("gmail:")) known.add(c.source_ref.slice(6));
  }
  const fresh = messages.filter((m) => !known.has(m.id));
  const result: EmailSyncResult = { looked: fresh.length, proposed: 0, skipped: 0 };
  if (!fresh.length) return result;

  const [areas, projects, openItems, memories] = await Promise.all([
    store.listAreas(), store.listProjects(), store.listItems({ open: true, limit: 300 }), store.listMemories({ limit: 80 }),
  ]);
  const ctx = {
    today: when.today, timezone: when.tz, areas, projects: projects.filter((p) => p.status === "active"),
    openItems, memories, source: "email" as const,
  };

  for (const m of fresh) {
    const base = {
      gmail_id: m.id, subject: m.subject.slice(0, 300) || null, sender: m.from.slice(0, 300) || null,
      received_at: m.date, item_id: null, is_mock: opts.mock,
    };
    const raw = looksActionable(m) ? await extract(claudeConfigured() ? claudeText(m) : rulesText(m), ctx) : null;
    const proposal = raw && raw.engine === "rules" ? retitleForEmail(raw, m, when.today) : raw;
    const items = (proposal?.items ?? []).slice(0, 3);
    if (!proposal || !items.length) {
      await store.createEmail({ ...base, decision: "skipped", capture_id: null });
      result.skipped++;
      continue;
    }
    const capture = await store.createCapture({ raw_text: captureText(m), source_type: "gmail", source_ref: `gmail:${m.id}` });
    await store.updateCapture(capture.id, {
      status: "proposed", engine: proposal.engine,
      // Emails don't ask questions: Nicole answers by editing, or ignores the suggestion.
      extraction: { ...proposal, items, questions: [] }, error: null,
    });
    await store.createEmail({ ...base, decision: "pending", capture_id: capture.id });
    result.proposed++;
  }
  return result;
}
