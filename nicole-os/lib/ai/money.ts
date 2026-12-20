import type { Recurrence } from "@/lib/types";

/** Rule-based amount + recurrence extraction ("€120", "50 dollars", "every month"). */

const SYMBOLS: Record<string, string> = {
  "€": "EUR", eur: "EUR", euro: "EUR", euros: "EUR",
  $: "USD", usd: "USD", dollar: "USD", dollars: "USD",
  "£": "GBP", gbp: "GBP", pound: "GBP", pounds: "GBP",
  chf: "CHF", brl: "BRL", "r$": "BRL", reais: "BRL",
};

function toNumber(raw: string): number | null {
  let s = raw.trim();
  // 1.234,56 (European) → 1234.56 ; 1,234.56 → 1234.56 ; 12,50 → 12.50
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else if (/^\d{1,3}(,\d{3})+(\.\d{1,2})?$/.test(s)) s = s.replace(/,/g, "");
  else s = s.replace(",", ".");
  const n = Number(s);
  return Number.isFinite(n) && n > 0 && n < 1e9 ? Math.round(n * 100) / 100 : null;
}

export function parseAmount(text: string): { amount: number; currency: string; matched: string } | null {
  const sym = "(r\\$|€|\\$|£|eur|usd|gbp|chf|brl)";
  const word = "(euros?|eur|dollars?|usd|pounds?|gbp|chf|brl|reais|€)";
  const num = "(\\d{1,3}(?:[.,]\\d{3})+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)";
  const lower = text.toLowerCase();
  let m = lower.match(new RegExp(`${sym}\\s?${num}(?![\\d/])`));
  if (m) {
    const amount = toNumber(m[2]);
    if (amount !== null) return { amount, currency: SYMBOLS[m[1]], matched: m[0] };
  }
  m = lower.match(new RegExp(`(?<![\\d/])${num}\\s?${word}\\b`)) ?? lower.match(new RegExp(`(?<![\\d/])${num}€`));
  if (m) {
    const amount = toNumber(m[1]);
    const cur = m[2] ? SYMBOLS[m[2]] : "EUR";
    if (amount !== null && cur) return { amount, currency: cur, matched: m[0] };
  }
  return null;
}

const RECURRENCE_PATTERNS: [RegExp, Recurrence][] = [
  [/\b(?:every|each)\s+(?:day|morning|evening|night)\b|\bdaily\b/, "daily"],
  [/\b(?:every|each)\s+(?:two|2|other)\s+weeks?\b|\bfortnightly\b|\bbi-?weekly\b/, "biweekly"],
  [/\b(?:every|each)\s+(?:three|3)\s+months\b|\bquarterly\b|\bevery quarter\b/, "quarterly"],
  [/\b(?:every|each)\s+(?:year|anniversary)\b|\byearly\b|\bannually\b|\bannual\b|\bper year\b|\ba year\b/, "yearly"],
  [/\b(?:of\s+)?(?:every|each)\s+month\b|\bmonthly\b|\bper month\b|\ba month\b/, "monthly"],
  [/\b(?:every|each)\s+(?:week|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b|\bweekly\b|\bper week\b/, "weekly"],
];

export function parseRecurrence(text: string): { recurrence: Recurrence; matched: string } | null {
  const lower = text.toLowerCase();
  for (const [re, r] of RECURRENCE_PATTERNS) {
    const m = lower.match(re);
    if (m) {
      // "every Friday": keep the weekday so the date parser still finds the next Friday.
      const hasWeekday = /monday|tuesday|wednesday|thursday|friday|saturday|sunday/.test(m[0]);
      const matched = hasWeekday ? m[0].split(/\s+/)[0] : m[0];
      return { recurrence: r, matched };
    }
  }
  return null;
}
