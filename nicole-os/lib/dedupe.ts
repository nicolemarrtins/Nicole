import { diffDays } from "@/lib/dates";
import type { Item } from "@/lib/types";

/**
 * Duplicate detection. Two records are "probably the same obligation" when
 * their meaningful words overlap strongly and their dates don't contradict.
 * Example: "Pay electricity bill on 30 Nov" ≈ "Electricity bill due 30 Nov".
 */

const STOP = new Set(
  ("a an the my our your his her their to for of on in at by with and or from about " +
    "i me we need needs must should have has got get do does please remind remember " +
    "dont don't forget it this that is are be due next new some").split(" "),
);

const SYNONYMS: Record<string, string> = {
  payment: "pay", paid: "pay", paying: "pay", pays: "pay",
  renewal: "renew", renewing: "renew", renews: "renew", expire: "renew", expires: "renew", expiry: "renew",
  phone: "call", ring: "call",
  purchase: "buy", order: "buy",
  appointment: "appt", booking: "book",
  email: "mail", "e-mail": "mail",
  invoice: "bill",
  flat: "apartment",
  vet: "vet", vets: "vet",
};

function stem(w: string): string {
  if (SYNONYMS[w]) return SYNONYMS[w];
  let s = w;
  if (s.length > 4 && s.endsWith("ies")) s = s.slice(0, -3) + "y";
  else if (s.length > 4 && s.endsWith("ing")) s = s.slice(0, -3);
  else if (s.length > 3 && s.endsWith("ed")) s = s.slice(0, -2);
  else if (s.length > 3 && s.endsWith("s") && !s.endsWith("ss")) s = s.slice(0, -1);
  return SYNONYMS[s] ?? s;
}

export function tokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[—–]/g, " ")
      .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
      .split(/\s+/)
      .filter((w) => w && !STOP.has(w) && !/^\d+$/.test(w))
      .map(stem)
      .filter((w) => w.length > 1),
  );
}

export function similarity(
  a: { title: string; due_date?: string | null; kind?: string },
  b: { title: string; due_date?: string | null; kind?: string },
): number {
  const ta = tokens(a.title);
  const tb = tokens(b.title);
  if (!ta.size || !tb.size) return 0;
  let inter = 0;
  for (const t of ta) if (tb.has(t)) inter++;
  // Overlap relative to the smaller set: "Call bank" vs "Call the bank about mortgage" still matches.
  const overlap = inter / Math.min(ta.size, tb.size);
  const jaccard = inter / (ta.size + tb.size - inter);
  let score = 0.6 * jaccard + 0.4 * overlap;
  if (inter < 2 && Math.min(ta.size, tb.size) > 1) score *= 0.6; // one shared word isn't enough

  if (a.due_date && b.due_date) {
    const gap = Math.abs(diffDays(a.due_date, b.due_date));
    if (gap === 0) score += 0.15;
    else if (gap > 14) score -= 0.5; // same bill, different month → different obligation
  }
  if (a.kind && b.kind && a.kind === b.kind) score += 0.05;
  return Math.max(0, Math.min(1, Math.round(score * 100) / 100));
}

export const DUPLICATE_THRESHOLD = 0.62;

export function findDuplicate(
  candidate: { title: string; due_date?: string | null; kind?: string },
  existing: Pick<Item, "id" | "title" | "due_date" | "kind">[],
): { id: string; title: string; due_date: string | null; score: number } | null {
  let best: { id: string; title: string; due_date: string | null; score: number } | null = null;
  for (const e of existing) {
    const score = similarity(candidate, e);
    if (score >= DUPLICATE_THRESHOLD && (!best || score > best.score)) {
      best = { id: e.id, title: e.title, due_date: e.due_date, score };
    }
  }
  return best;
}
