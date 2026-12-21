import { addDays, diffDays } from "@/lib/dates";
import { tokens } from "@/lib/dedupe";
import type { Transaction } from "@/lib/integrations/types";
import { isOpen, type Item, type Recurrence } from "@/lib/types";

/**
 * Bank intelligence. Everything here is a SUGGESTION for Nicole to confirm: a transaction
 * is never used to complete an item or create one by itself. No financial advice.
 */

export function merchantKey(t: Pick<Transaction, "merchant">): string {
  return (t.merchant ?? "")
    .toLowerCase()
    .replace(/\b(dd|sto|pos|card|payment|purchase|ref|direct debit)\b/g, " ")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .slice(0, 3)
    .join(" ");
}

const sharesWord = (a: string, b: string) => {
  const ta = tokens(a);
  return [...tokens(b)].some((t) => ta.has(t));
};

/** "NETFLIX.COM" → "Netflix", "Spotify P0F3A" → "Spotify", "J MURPHY RENT STO" → "J Murphy Rent". */
export function prettyMerchant(raw: string): string {
  const words = raw
    .replace(/\.(com|ie|co\.uk|net|org)\b/gi, "")
    .split(/[\s*/]+/)
    .filter((w) => w && !/\d/.test(w) && !/^(dd|sto|pos|ref|card|payment|purchase|ltd|limited)$/i.test(w));
  const name = words.map((w) => (w.length <= 1 ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())).join(" ");
  return name || raw.trim();
}

export interface PaidSuggestion {
  item: Item;
  tx: Transaction;
  /** CONFIRMED-grade evidence is never claimed: this is always "looks like". */
  reason: string;
}

/** Open payments with an amount that a recent debit appears to have paid. */
export function matchPayments(items: Item[], txs: Transaction[], today: string): PaidSuggestion[] {
  const out: PaidSuggestion[] = [];
  const used = new Set<string>();
  const payable = items.filter((i) => isOpen(i) && (i.kind === "payment" || i.kind === "renewal") && i.amount != null);
  for (const item of payable) {
    const lo = item.due_date ? addDays(item.due_date, -7) : addDays(today, -10);
    const hi = item.due_date ? addDays(item.due_date, 5) : today;
    const candidates = txs.filter((t) =>
      t.amount < 0 && !used.has(t.id) && t.match_state !== "confirmed" && t.match_state !== "dismissed" &&
      Math.abs(Math.abs(t.amount) - item.amount!) < 0.01 &&
      (!item.currency || t.currency === item.currency) &&
      t.booked_on >= lo && t.booked_on <= hi && t.booked_on <= today,
    );
    const named = candidates.filter((t) => t.merchant && sharesWord(item.title, t.merchant));
    const pick = named[0] ?? (candidates.length === 1 ? candidates[0] : undefined);
    if (!pick) continue;
    used.add(pick.id);
    out.push({
      item, tx: pick,
      reason: named.length
        ? `${pick.merchant} took the same amount on ${pick.booked_on}`
        : `A payment of the same amount left your account on ${pick.booked_on} (${pick.merchant ?? "no description"})`,
    });
  }
  return out;
}

export interface RecurringSuggestion {
  key: string;
  merchant: string;  // as the bank wrote it
  name: string;      // tidied, for titles
  amount: number;
  currency: string;
  recurrence: Recurrence;
  last: string;
  next: string;
  count: number;
  txIds: string[];
}

const CADENCE: { r: Recurrence; min: number; max: number; days: number }[] = [
  { r: "weekly", min: 6, max: 8, days: 7 },
  { r: "monthly", min: 26, max: 35, days: 30 },
  { r: "quarterly", min: 85, max: 97, days: 91 },
  { r: "yearly", min: 350, max: 380, days: 365 },
];

/**
 * Debits that repeat on a steady cadence with a steady amount, and aren't tracked yet.
 * Labelled INFERRED wherever shown: a pattern, not a fact.
 */
export function detectRecurring(txs: Transaction[], items: Item[], today: string): RecurringSuggestion[] {
  const groups = new Map<string, Transaction[]>();
  for (const t of txs) {
    if (t.amount >= 0 || !t.merchant) continue;
    const k = merchantKey(t);
    if (!k) continue;
    groups.set(k, [...(groups.get(k) ?? []), t]);
  }
  const tracked = items.filter((i) => i.status !== "cancelled" && (i.recurrence || i.kind === "payment" || i.kind === "renewal"));
  const out: RecurringSuggestion[] = [];
  for (const [key, list] of groups) {
    if (list.some((t) => t.recurring_dismissed)) continue;
    const sorted = [...list].sort((a, b) => a.booked_on.localeCompare(b.booked_on));
    if (sorted.length < 2) continue;
    const gaps = sorted.slice(1).map((t, i) => diffDays(t.booked_on, sorted[i].booked_on));
    const cadence = CADENCE.find((c) => gaps.every((g) => g >= c.min && g <= c.max));
    if (!cadence) continue;
    if (cadence.r === "weekly" && sorted.length < 3) continue;
    const amounts = sorted.map((t) => Math.abs(t.amount));
    const avg = amounts.reduce((a, b) => a + b, 0) / amounts.length;
    if (amounts.some((a) => Math.abs(a - avg) > avg * 0.1)) continue;
    const last = sorted[sorted.length - 1];
    if (diffDays(today, last.booked_on) > cadence.days * 1.6) continue; // stopped
    const merchant = last.merchant!;
    // Already tracked: a shared word, and (when the item has an amount) a similar amount —
    // "Pay Electric Ireland bill" €84 is not "THREE IRELAND" €25.
    const amount = Math.abs(last.amount);
    if (tracked.some((i) => sharesWord(i.title, merchant) && (i.amount == null || Math.abs(i.amount - amount) <= amount * 0.15))) continue;
    out.push({
      key, merchant, name: prettyMerchant(merchant), amount: Math.abs(last.amount), currency: last.currency, recurrence: cadence.r,
      last: last.booked_on, next: addDays(last.booked_on, cadence.days), count: sorted.length, txIds: sorted.map((t) => t.id),
    });
  }
  return out.sort((a, b) => b.amount - a.amount);
}
