import { addDays, diffDays } from "@/lib/dates";
import { isOpen, type Item, type Priority } from "@/lib/types";

const PRIORITY_RANK: Record<Priority, number> = { critical: 0, high: 1, medium: 2, low: 3 };

export function byUrgency(a: Item, b: Item): number {
  const ad = a.due_date ?? "9999-12-31";
  const bd = b.due_date ?? "9999-12-31";
  return ad.localeCompare(bd) || PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] ||
    (a.due_time ?? "99").localeCompare(b.due_time ?? "99");
}

export const isWaiting = (i: Item) => i.kind === "waiting" || i.status === "waiting";

/** The date that matters for an item: follow-up date for waiting items, otherwise due date. */
export function keyDate(i: Item): string | null {
  return isWaiting(i) ? i.follow_up_on ?? i.due_date : i.due_date;
}

export interface Dashboard {
  overdue: Item[];
  today: Item[];
  upcoming: Item[];      // next 7 days, excluding today
  waiting: Item[];
  followUpsDue: Item[];  // waiting items whose follow-up date has arrived
  undated: Item[];
  money: Item[];         // open payments/renewals in the next 30 days or overdue
  completedToday: Item[];
}

export function buildDashboard(items: Item[], today: string): Dashboard {
  const open = items.filter(isOpen);
  const waiting = open.filter(isWaiting).sort((a, b) => (keyDate(a) ?? "9").localeCompare(keyDate(b) ?? "9"));
  const actions = open.filter((i) => !isWaiting(i) && !["risk", "decision"].includes(i.kind));
  const in7 = addDays(today, 7);
  const in30 = addDays(today, 30);

  return {
    overdue: actions.filter((i) => i.due_date && i.due_date < today).sort(byUrgency),
    today: actions.filter((i) => i.due_date === today).sort(byUrgency),
    upcoming: actions.filter((i) => i.due_date && i.due_date > today && i.due_date <= in7).sort(byUrgency),
    waiting,
    followUpsDue: waiting.filter((i) => keyDate(i) && keyDate(i)! <= today),
    undated: actions.filter((i) => !i.due_date).sort(byUrgency),
    money: actions
      .filter((i) => ["payment", "renewal"].includes(i.kind) && (!i.due_date || i.due_date <= in30))
      .sort(byUrgency),
    completedToday: items.filter((i) => i.status === "completed" && i.completed_at?.slice(0, 10) === today),
  };
}

export function overdueLabel(i: Item, today: string): string | null {
  const d = keyDate(i);
  if (!d || d >= today) return null;
  const n = diffDays(today, d);
  return n === 1 ? "1 day late" : `${n} days late`;
}

export function greeting(hour: number): string {
  if (hour < 5) return "Good evening";
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}
