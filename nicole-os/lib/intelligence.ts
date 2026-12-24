import { addDays, diffDays, relativeLabel } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { tokens } from "@/lib/dedupe";
import { monthlyFactor } from "@/lib/recurrence";
import { isOpen, type Area, type Capture, type Item, type Memory, type Project, type SyncImport } from "@/lib/types";
import { byUrgency, isWaiting, keyDate } from "@/lib/views";
import { detectRecurring, matchPayments } from "@/lib/bank";
import { eventsOn } from "@/lib/events";
import type { CalendarEvent, Transaction } from "@/lib/integrations/types";

/**
 * Personal intelligence, computed from Nicole OS's own data. Deterministic on
 * purpose: every statement can be traced to a record, and guesses are labelled.
 */

export interface Snapshot {
  today: string;
  items: Item[];
  memories: Memory[];
  captures: Capture[];
  projects: Project[];
  areas: Area[];
  /** Phase 3, when connected (or sample data is loaded). */
  events?: CalendarEvent[];
  transactions?: Transaction[];
  tz?: string;
  /** Phase 4: recent Claude Project Syncs. */
  imports?: SyncImport[];
}

// ───────────────────────── importance ─────────────────────────

/**
 * 0–1: how much an item deserves Nicole's attention right now.
 * Factors: deadline proximity, overdue, money, explicit priority, promises to
 * people, waiting age, recurrence.
 */
export function importance(i: Item, today: string): number {
  if (!isOpen(i)) return 0;
  let s = 0.15;
  const d = keyDate(i);
  if (d) {
    const days = diffDays(d, today);
    if (days < 0) s += 0.45 + Math.min(0.15, -days * 0.01);
    else if (days === 0) s += 0.4;
    else if (days <= 2) s += 0.3;
    else if (days <= 7) s += 0.18;
    else if (days <= 30) s += 0.06;
  }
  if (i.kind === "payment" || i.kind === "renewal") s += 0.12 + (i.amount && i.amount >= 500 ? 0.06 : 0);
  if (i.kind === "deadline") s += 0.1;
  if (i.kind === "commitment") s += 0.1; // someone is counting on her
  s += { low: -0.08, medium: 0, high: 0.12, critical: 0.22 }[i.priority];
  if (isWaiting(i) && i.requested_on) s += Math.min(0.12, diffDays(today, i.requested_on) * 0.008);
  return Math.max(0, Math.min(1, Math.round(s * 100) / 100));
}

/** Only interrupt for things that genuinely deserve it (notification threshold). */
export const INTERRUPT_THRESHOLD = 0.6;

// ───────────────────────── what am I forgetting? ─────────────────────────

export type Certainty = "confirmed" | "possible" | "inferred";

export interface Finding {
  certainty: Certainty;
  title: string;
  reason: string;
  itemId?: string;
  memoryId?: string;
  captureId?: string;
  projectId?: string;
  score: number;
}

/** "today", "tomorrow", "3 days ago", "on Friday", "on 1 Mar 2027" — for use mid-sentence. */
export function whenPhrase(d: string, today: string): string {
  const l = relativeLabel(d, today);
  if (/^(Today|Tomorrow|Yesterday)$/.test(l) || l.endsWith("ago")) return l.toLowerCase();
  return `on ${l}`;
}

const ACTIONABLE = (i: Item) => isOpen(i) && !["risk", "decision"].includes(i.kind);

export function whatAmIForgetting(s: Snapshot, limit = 12): Finding[] {
  const { today } = s;
  const out: Finding[] = [];
  const open = s.items.filter(ACTIONABLE);
  const seen = new Set<string>();
  const fromSync = new Set(s.items.filter((i) => i.source_type === "claude_sync").map((i) => i.id));
  const add = (f: Finding) => {
    const key = f.itemId ?? f.memoryId ?? f.captureId ?? f.projectId ?? f.title;
    if (seen.has(key)) return;
    seen.add(key);
    const reason = f.itemId && fromSync.has(f.itemId) && !f.reason.includes("Claude Sync") ? `${f.reason} · Source: Claude Sync` : f.reason;
    out.push({ ...f, reason, score: Math.round(f.score * 100) / 100 });
  };
  const money = (i: Item) => (i.amount != null ? ` (${formatMoney(i.amount, i.currency)})` : "");

  // Bank evidence first, so an item that looks paid isn't also reported as overdue.
  const txs = s.transactions ?? [];
  for (const m of matchPayments(open, txs, today)) {
    add({ certainty: "possible", itemId: m.item.id, title: m.item.title, reason: `Looks paid already: ${m.reason}. Confirm it on the Money page.`, score: 0.6 });
  }

  // CONFIRMED — stated in your records.
  for (const i of open) {
    const d = keyDate(i);
    if (!d) continue;
    const days = diffDays(d, today);
    if (isWaiting(i) && days <= 0) {
      add({ certainty: "confirmed", itemId: i.id, title: `Follow up: ${i.title}`, reason: `${days === 0 ? "Follow-up is due today" : `Follow-up was due ${whenPhrase(d, today)}`}${i.requested_on ? ` · asked ${diffDays(today, i.requested_on)} days ago` : ""}`, score: importance(i, today) });
    } else if (!isWaiting(i) && days < 0) {
      add({ certainty: "confirmed", itemId: i.id, title: i.title + money(i), reason: `Overdue — was due ${whenPhrase(d, today)}`, score: importance(i, today) });
    } else if ((i.kind === "payment" || i.kind === "commitment") && days <= 3) {
      add({ certainty: "confirmed", itemId: i.id, title: i.title + money(i), reason: `${i.kind === "payment" ? "Payment" : "Promise"} due ${whenPhrase(d, today)}`, score: importance(i, today) });
    } else if ((i.kind === "deadline" || i.kind === "milestone") && days <= 7) {
      add({ certainty: "confirmed", itemId: i.id, title: i.title, reason: `${i.kind === "deadline" ? "Deadline" : "Milestone"} ${whenPhrase(d, today)}`, score: importance(i, today) });
    } else if (i.kind === "renewal" && days <= 30) {
      add({ certainty: "confirmed", itemId: i.id, title: i.title + money(i), reason: `Renewal ${whenPhrase(d, today)}`, score: importance(i, today) });
    }
  }

  // POSSIBLE — patterns that often mean something slipped.
  for (const i of open) {
    const age = diffDays(today, i.created_at.slice(0, 10));
    if (i.kind === "commitment" && !i.due_date && age >= 5) {
      add({ certainty: "possible", itemId: i.id, title: i.title, reason: `You promised this${i.promised_to ? ` to ${i.promised_to}` : ""} ${age} days ago and it has no date`, score: 0.5 + Math.min(0.2, age / 100) });
    } else if (isWaiting(i) && !keyDate(i) && age >= 5) {
      add({ certainty: "possible", itemId: i.id, title: i.title, reason: `Waiting for ${age} days with no follow-up date`, score: 0.45 + Math.min(0.2, age / 100) });
    } else if ((i.priority === "high" || i.priority === "critical") && !i.due_date && !isWaiting(i)) {
      add({ certainty: "possible", itemId: i.id, title: i.title, reason: "Marked important but has no date", score: 0.45 });
    } else if (!i.due_date && !isWaiting(i) && age >= 14) {
      add({ certainty: "possible", itemId: i.id, title: i.title, reason: `Captured ${age} days ago, still no date or progress`, score: 0.3 + Math.min(0.15, age / 200) });
    }
  }
  const pending = s.captures.filter((c) => c.status === "proposed" || c.status === "failed" || c.status === "pending");
  for (const c of pending.slice(0, 3)) {
    add({ certainty: "possible", captureId: c.id, title: `“${c.raw_text.slice(0, 80)}${c.raw_text.length > 80 ? "…" : ""}”`, reason: "Captured but never confirmed", score: 0.4 });
  }
  for (const p of s.projects.filter((p) => p.status === "active")) {
    const all = s.items.filter((i) => i.project_id === p.id);
    if (all.length > 0 && !all.some(ACTIONABLE)) {
      add({ certainty: "possible", projectId: p.id, title: p.name, reason: "Active project with no next action", score: 0.35 });
    }
  }

  // Imported Claude updates: risks Claude flagged, in projects that are still active.
  const activeProjects = new Map(s.projects.filter((p) => p.status === "active").map((p) => [p.id, p]));
  for (const i of s.items) {
    if (i.kind !== "risk" || !isOpen(i) || i.source_type !== "claude_sync" || !i.project_id || !activeProjects.has(i.project_id)) continue;
    if (diffDays(today, i.created_at.slice(0, 10)) > 45) continue;
    add({ certainty: "possible", itemId: i.id, title: i.title, reason: `Risk raised for ${activeProjects.get(i.project_id)!.name} in a Claude Sync — is anything planned to handle it?`, score: 0.42 });
  }

  // INFERRED — not stated anywhere; derived. Presented as a question, never as fact.
  for (const m of s.memories) {
    if (!m.relevant_on) continue;
    const days = diffDays(m.relevant_on, today);
    if (days < 0 || days > 120) continue;
    const mt = tokens(m.content);
    const acted = open.some((i) => {
      let shared = 0;
      for (const w of tokens(i.title)) if (mt.has(w)) shared++;
      return shared >= 2 || i.id === m.related_item_id;
    });
    if (!acted) {
      add({ certainty: "inferred", memoryId: m.id, title: m.content, reason: `This is ${whenPhrase(m.relevant_on, today)} and nothing is planned for it — does it need action?`, score: 0.4 + (120 - days) / 400 });
    }
  }
  for (const i of open.filter(isWaiting)) {
    const asked = i.requested_on ?? i.created_at.slice(0, 10);
    const age = diffDays(today, asked);
    if (age >= 14) add({ certainty: "inferred", itemId: i.id, title: i.title, reason: `${age} days without an answer — ${i.waiting_on ?? "they"} may have forgotten`, score: 0.35 + Math.min(0.2, age / 150) });
  }

  for (const r of detectRecurring(txs, s.items, today)) {
    add({
      certainty: "inferred", title: `${r.name} — ${formatMoney(r.amount, r.currency)} ${r.recurrence}?`,
      reason: `${r.count} similar payments in your bank account, last on ${relativeLabel(r.last, today)}, and nothing in Nicole OS tracks it`,
      score: 0.3 + Math.min(0.2, r.amount / 2000),
    });
  }

  // A project kept up to date through Claude Sync that hasn't had one for a while.
  const lastSync = new Map<string, string>();
  for (const imp of s.imports ?? []) {
    if (imp.status !== "applied" || !imp.applied_at || !imp.project_id) continue;
    const d = imp.applied_at.slice(0, 10);
    if (!lastSync.has(imp.project_id) || lastSync.get(imp.project_id)! < d) lastSync.set(imp.project_id, d);
  }
  for (const [pid, d] of lastSync) {
    const p = activeProjects.get(pid);
    const age = diffDays(today, d);
    if (!p || age < 14) continue;
    const openFromSync = s.items.filter((i) => i.project_id === pid && fromSync.has(i.id) && ACTIONABLE(i)).length;
    if (!openFromSync) continue;
    add({ certainty: "inferred", projectId: pid, title: p.name, reason: `Last Claude Sync was ${age} days ago and ${openFromSync} item${openFromSync > 1 ? "s" : ""} from it ${openFromSync > 1 ? "are" : "is"} still open — they may be out of date`, score: 0.32 });
  }

  const order: Record<Certainty, number> = { confirmed: 0, possible: 1, inferred: 2 };
  return out.sort((a, b) => order[a.certainty] - order[b.certainty] || b.score - a.score).slice(0, limit);
}

// ───────────────────────── daily briefing ─────────────────────────

export interface Briefing {
  overdue: Item[];
  today: Item[];
  moneyToday: Item[];
  moneyWeek: Item[];
  followUps: Item[];
  work: Item[];
  /** Claude Syncs applied since yesterday, with the projects they touched. */
  workUpdates: { count: number; projects: string[] };
  dontForget: Finding | null;
  pendingCaptures: number;
  events: CalendarEvent[];
}

export function dailyBriefing(s: Snapshot): Briefing {
  const { today } = s;
  const open = s.items.filter(ACTIONABLE);
  const actions = open.filter((i) => !isWaiting(i));
  const work = s.areas.find((a) => a.slug === "work");
  const overdue = actions.filter((i) => i.due_date && i.due_date < today).sort(byUrgency);
  const todays = actions.filter((i) => i.due_date === today).sort(byUrgency);
  const money = actions.filter((i) => i.kind === "payment" || i.kind === "renewal");
  const shown = new Set([...overdue, ...todays].map((i) => i.id));
  const dontForget =
    whatAmIForgetting(s, 20).find((f) => !f.itemId || !shown.has(f.itemId)) ?? null;
  return {
    overdue,
    today: todays,
    moneyToday: money.filter((i) => i.due_date === today),
    moneyWeek: money.filter((i) => i.due_date && i.due_date > today && i.due_date <= addDays(today, 7)).sort(byUrgency),
    followUps: open.filter((i) => isWaiting(i) && keyDate(i) && keyDate(i)! <= today),
    work: work ? actions.filter((i) => i.area_id === work.id && i.due_date && i.due_date <= addDays(today, 2)).sort(byUrgency) : [],
    workUpdates: recentSyncs(s),
    dontForget,
    pendingCaptures: s.captures.filter((c) => ["pending", "proposed", "failed"].includes(c.status)).length,
    events: s.events && s.tz ? eventsOn(s.events, today, s.tz) : [],
  };
}

function recentSyncs(s: Snapshot): { count: number; projects: string[] } {
  const since = addDays(s.today, -1);
  const recent = (s.imports ?? []).filter((i) => i.status === "applied" && i.applied_at && i.applied_at.slice(0, 10) >= since &&
    i.result && i.result.created + i.result.updated + i.result.completed + i.result.memories > 0);
  const names = [...new Set(recent.map((i) => s.projects.find((p) => p.id === i.project_id)?.name).filter((n): n is string => Boolean(n)))];
  return { count: recent.length, projects: names };
}

// ───────────────────────── weekly reset ─────────────────────────

export interface WeeklyReset {
  mustDo: Item[];
  important: Item[];
  money: Item[];
  moneyTotals: { currency: string; total: number }[];
  work: Item[];
  personal: Item[];
  waiting: Item[];
  renewals: Item[];
  dontForget: Finding[];
  doneLastWeek: number;
  stalledProjects: Project[];
}

export function weeklyReset(s: Snapshot): WeeklyReset {
  const { today } = s;
  const in7 = addDays(today, 7);
  const open = s.items.filter(ACTIONABLE);
  const actions = open.filter((i) => !isWaiting(i));
  const areaSlug = (id: string | null) => s.areas.find((a) => a.id === id)?.slug;
  const week = actions.filter((i) => i.due_date && i.due_date <= in7).sort(byUrgency);

  const used = new Set<string>();
  const take = (list: Item[]) => list.filter((i) => !used.has(i.id) && (used.add(i.id), true));

  const mustDo = take(
    week.filter((i) => i.due_date! < today || i.priority === "high" || i.priority === "critical" || i.kind === "deadline" || i.kind === "commitment"),
  );
  const money = take(actions.filter((i) => (i.kind === "payment") && i.due_date && i.due_date <= addDays(today, 14)).sort(byUrgency));
  const work = take(week.filter((i) => areaSlug(i.area_id) === "work"));
  const personal = take(week.filter((i) => ["personal", "self", "pets", "home"].includes(areaSlug(i.area_id) ?? "")));
  const important = take(week);
  const renewals = actions.filter((i) => i.kind === "renewal" && i.due_date && i.due_date <= addDays(today, 60)).sort(byUrgency);

  const totals = new Map<string, number>();
  for (const i of [...mustDo, ...money, ...important, ...work, ...personal]) {
    if (i.kind === "payment" && i.amount != null) totals.set(i.currency ?? "EUR", (totals.get(i.currency ?? "EUR") ?? 0) + i.amount);
  }
  const weekAgo = new Date(Date.now() - 7 * 86_400_000).toISOString();
  return {
    mustDo, important, money, work, personal, renewals,
    moneyTotals: [...totals].map(([currency, total]) => ({ currency, total: Math.round(total * 100) / 100 })),
    waiting: open.filter(isWaiting).sort((a, b) => (keyDate(a) ?? "9").localeCompare(keyDate(b) ?? "9")),
    dontForget: whatAmIForgetting(s, 30).filter((f) => f.certainty !== "confirmed").slice(0, 5),
    doneLastWeek: s.items.filter((i) => i.status === "completed" && (i.completed_at ?? "") >= weekAgo).length,
    stalledProjects: s.projects.filter((p) => p.status === "active" && !open.some((i) => i.project_id === p.id)),
  };
}

// ───────────────────────── money radar ─────────────────────────

export interface MoneyRadar {
  monthlyCommitments: { currency: string; total: number }[];
  recurring: Item[];
  upcomingLarge: Item[];
}

export function moneyRadar(s: Snapshot): MoneyRadar {
  const open = s.items.filter((i) => isOpen(i) && (i.kind === "payment" || i.kind === "renewal"));
  // One entry per recurring obligation (the next open occurrence).
  const byTitle = new Map<string, Item>();
  for (const i of open.filter((i) => i.recurrence).sort(byUrgency)) {
    const k = i.title.toLowerCase();
    if (!byTitle.has(k)) byTitle.set(k, i);
  }
  const recurring = [...byTitle.values()];
  const totals = new Map<string, number>();
  for (const i of recurring) {
    if (i.amount == null || !i.recurrence) continue;
    const c = i.currency ?? "EUR";
    totals.set(c, (totals.get(c) ?? 0) + i.amount * monthlyFactor(i.recurrence));
  }
  return {
    recurring,
    monthlyCommitments: [...totals].map(([currency, total]) => ({ currency, total: Math.round(total * 100) / 100 })),
    upcomingLarge: open
      .filter((i) => i.amount != null && i.amount >= 300 && i.due_date && i.due_date <= addDays(s.today, 60))
      .sort(byUrgency),
  };
}
