import { formatMoney } from "@/lib/format";
import { eventsOn, eventTimeLabel } from "@/lib/events";
import { dailyBriefing, importance, INTERRUPT_THRESHOLD, type Snapshot } from "@/lib/intelligence";
import { isWaiting } from "@/lib/views";
import type { NotificationRecord } from "@/lib/integrations/types";
import type { Item } from "@/lib/types";

/**
 * Which push notifications to send right now. Proactive, not annoying:
 * - nothing during quiet hours (22:00–07:59 local);
 * - at most one morning digest a day, and only if there is something worth saying;
 * - an individual push only for items above the interruption threshold, once per item per day;
 * - one evening nudge if today's things are still open;
 * - every notification has a dedupe key, so the same thing is never sent twice.
 */

export interface Reminder extends NotificationRecord {
  url: string;
}

export const QUIET_FROM = 22;
export const QUIET_UNTIL = 8;
export const BRIEFING_HOUR = 8;
export const CHECKIN_HOUR = 19;
const MAX_URGENT_PER_RUN = 2;

const label = (i: Item) => `${i.title}${i.amount != null ? ` (${formatMoney(i.amount, i.currency)})` : ""}`;

export function composeReminders(s: Snapshot, hour: number): Reminder[] {
  if (hour >= QUIET_FROM || hour < QUIET_UNTIL) return [];
  const { today } = s;
  const out: Reminder[] = [];
  const b = dailyBriefing(s);

  if (hour >= BRIEFING_HOUR && hour < 12) {
    const lines: string[] = [];
    if (b.overdue.length) lines.push(`${b.overdue.length} overdue: ${b.overdue.slice(0, 2).map(label).join(", ")}`);
    const todayActions = b.today.filter((i) => !b.overdue.includes(i));
    if (todayActions.length) lines.push(`Today: ${todayActions.slice(0, 3).map(label).join(", ")}`);
    const events = s.events && s.tz ? eventsOn(s.events, today, s.tz) : [];
    if (events.length) lines.push(`Calendar: ${events.slice(0, 2).map((e) => `${e.title} ${eventTimeLabel(e, s.tz!).toLowerCase()}`).join(", ")}`);
    if (b.followUps.length) lines.push(`Follow up: ${b.followUps.slice(0, 2).map((i) => i.title).join(", ")}`);
    if (b.pendingCaptures) lines.push(`${b.pendingCaptures} suggestion${b.pendingCaptures === 1 ? "" : "s"} to review`);
    if (lines.length) {
      out.push({
        dedupe_key: `briefing:${today}`, title: "Your day", body: lines.join("\n"), item_id: null,
        importance: Math.max(0.5, ...[...b.overdue, ...b.today].map((i) => importance(i, today))), url: "/briefing",
      });
    }
  }

  // Urgent items: only what clears the interruption bar, and only once a day each.
  const urgent = s.items
    .filter((i) => i.due_date && i.due_date <= today && !isWaiting(i))
    .map((i) => ({ i, score: importance(i, today) }))
    .filter((x) => x.score >= Math.max(INTERRUPT_THRESHOLD, 0.75))
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_URGENT_PER_RUN);
  // In the morning the digest already covers them; individual pushes are for later in the day.
  if (hour >= 12) {
    for (const { i, score } of urgent) {
      out.push({
        dedupe_key: `item:${i.id}:${today}`, title: i.due_date! < today ? "Overdue" : "Due today", body: label(i),
        item_id: i.id, importance: score, url: `/tasks`,
      });
    }
  }

  if (hour >= CHECKIN_HOUR) {
    const left = b.today.length + b.overdue.length;
    if (left) {
      out.push({
        dedupe_key: `checkin:${today}`, title: "Evening check-in",
        body: `${left} thing${left === 1 ? "" : "s"} from today still open. Two minutes to sort them?`,
        item_id: null, importance: 0.5, url: "/checkin",
      });
    }
  }
  return out;
}
