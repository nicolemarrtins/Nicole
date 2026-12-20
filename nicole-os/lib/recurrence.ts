import { addDays, parseISODate, toISODate } from "@/lib/dates";
import type { Recurrence } from "@/lib/types";

/** Add whole months, clamping to the month's last day (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(iso: string, n: number, anchorDay?: number): string {
  const d = parseISODate(iso);
  const day = anchorDay ?? d.getUTCDate();
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, last));
  return toISODate(target);
}

/** The next occurrence after `iso`. */
export function nextOccurrence(iso: string, r: Recurrence): string {
  switch (r) {
    case "daily": return addDays(iso, 1);
    case "weekly": return addDays(iso, 7);
    case "biweekly": return addDays(iso, 14);
    case "monthly": return addMonths(iso, 1);
    case "quarterly": return addMonths(iso, 3);
    case "yearly": return addMonths(iso, 12);
  }
}

/** Monthly cost equivalent, for "known monthly commitments". */
export function monthlyFactor(r: Recurrence): number {
  return { daily: 30.44, weekly: 4.35, biweekly: 2.17, monthly: 1, quarterly: 1 / 3, yearly: 1 / 12 }[r];
}
