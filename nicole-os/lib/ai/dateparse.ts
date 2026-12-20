import { addDays, diffDays, isValidISODate, parseISODate, toISODate, weekdayIndex } from "@/lib/dates";

export interface DateMatch {
  date: string | null;     // resolved YYYY-MM-DD, or null if too vague
  time: string | null;     // HH:MM
  ambiguous: boolean;      // e.g. "next month", "in May" — ask before using
  approximate: string | null; // e.g. "2027-05" for "May 2027" (useful for facts)
  matched: string[];       // phrases to strip from the title
}

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5,
  jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9,
  oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
};
const MONTH_RE = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

const pad = (n: number) => String(n).padStart(2, "0");

function nextWeekday(today: string, target: number, minAhead = 0): string {
  let d = (target - weekdayIndex(today) + 7) % 7;
  if (d < minAhead) d += 7;
  return addDays(today, d);
}

/** Resolve day+month to the next occurrence on/after today (year rolls over). */
function dayMonth(today: string, day: number, month: number, year?: number): string | null {
  const y = year ?? Number(today.slice(0, 4));
  let iso = `${y}-${pad(month)}-${pad(day)}`;
  if (!isValidISODate(iso)) return null;
  if (year === undefined && diffDays(iso, today) < 0) {
    iso = `${y + 1}-${pad(month)}-${pad(day)}`;
    if (!isValidISODate(iso)) return null;
  }
  return iso;
}

function endOfMonth(iso: string): string {
  const d = parseISODate(iso);
  return toISODate(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)));
}

/** Rule-based date/time extraction from natural English. */
export function parseDate(text: string, today: string): DateMatch {
  const s = text.toLowerCase();
  const out: DateMatch = { date: null, time: null, ambiguous: false, approximate: null, matched: [] };
  const take = (re: RegExp): RegExpMatchArray | null => {
    const m = s.match(re);
    if (m) out.matched.push(m[0]);
    return m;
  };

  // ── time ──
  let m: RegExpMatchArray | null;
  if ((m = take(/\b(?:at|by|@)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/))) {
    let h = Number(m[1]) % 12;
    if (m[3] === "pm") h += 12;
    out.time = `${pad(h)}:${m[2] ?? "00"}`;
  } else if ((m = take(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/))) {
    let h = Number(m[1]) % 12;
    if (m[3] === "pm") h += 12;
    out.time = `${pad(h)}:${m[2] ?? "00"}`;
  } else if ((m = take(/\b(?:at\s+)?([01]?\d|2[0-3])[:h]([0-5]\d)\b/))) {
    out.time = `${pad(Number(m[1]))}:${m[2]}`;
  } else if ((m = take(/\bat\s+(1[0-2]|[1-9])\b(?!\s*(?:\/|-|\w))/))) {
    const h = Number(m[1]);
    out.time = `${pad(h < 8 ? h + 12 : h)}:00`; // "at 3" → 15:00
  }
  if (take(/\bafter work\b/)) out.time = out.time ?? "18:00";
  if (take(/\btonight\b|\bthis evening\b/)) {
    out.date = today;
    out.time = out.time ?? "19:00";
  }

  // ── absolute dates ──
  if ((m = take(/\b(\d{4})-(\d{2})-(\d{2})\b/)) && isValidISODate(m[0])) {
    out.date = m[0];
    return out;
  }
  // 15 December [2026] | 15th of Dec
  if ((m = take(new RegExp(`\\b(?:on\\s+)?(?:the\\s+)?(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+of)?\\s+${MONTH_RE}\\b(?:,?\\s+(\\d{4}))?`)))) {
    out.date = dayMonth(today, Number(m[1]), MONTHS[m[2]], m[3] ? Number(m[3]) : undefined);
    if (out.date) return out;
  }
  // December 15[th] [2026]
  if ((m = take(new RegExp(`\\b(?:on\\s+)?${MONTH_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?:,?\\s+(\\d{4}))?`)))) {
    out.date = dayMonth(today, Number(m[2]), MONTHS[m[1]], m[3] ? Number(m[3]) : undefined);
    if (out.date) return out;
  }
  // 15/12 or 15/12/2026 (day-first, European)
  if ((m = take(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/))) {
    const y = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : undefined;
    out.date = dayMonth(today, Number(m[1]), Number(m[2]), y);
    if (out.date) return out;
  }

  // ── relative dates ──
  if (take(/\bday after tomorrow\b/)) out.date = addDays(today, 2);
  else if (take(/\btomorrow\b|\btmrw\b/)) out.date = addDays(today, 1);
  else if (take(/\btoday\b|\bthis morning\b|\bthis afternoon\b/)) out.date = today;
  else if ((m = take(/\bin\s+(\d+|a|one|two|three)\s+(day|week|month)s?\b/))) {
    const nWord: Record<string, number> = { a: 1, one: 1, two: 2, three: 3 };
    const n = nWord[m[1]] ?? Number(m[1]);
    if (m[2] === "day") out.date = addDays(today, n);
    else if (m[2] === "week") out.date = addDays(today, 7 * n);
    else {
      const d = parseISODate(today);
      d.setUTCMonth(d.getUTCMonth() + n);
      out.date = toISODate(d);
    }
  } else if ((m = take(new RegExp(`\\b(?:(next|this|on)\\s+)?(${WEEKDAYS.join("|")})\\b`)))) {
    const target = WEEKDAYS.indexOf(m[2]);
    out.date = m[1] === "next" ? nextWeekday(today, target, 1) : nextWeekday(today, target, 0);
  } else if (take(/\b(?:this\s+)?weekend\b/)) out.date = nextWeekday(today, 6, 0);
  else if (take(/\bnext week\b/)) out.date = nextWeekday(today, 1, 1);
  else if (take(/\b(?:by\s+)?(?:the\s+)?end of (?:the\s+)?month\b/)) out.date = endOfMonth(today);
  else if (take(/\b(?:by\s+)?(?:the\s+)?end of (?:the\s+)?week\b/)) out.date = nextWeekday(today, 5, 0);
  else if ((m = take(/\b(?:on )?the (\d{1,2})(?:st|nd|rd|th)\b/))) {
    // "on the 5th" → the next 5th (this month or next), not next year.
    const t = parseISODate(today);
    const day = Number(m[1]);
    const thisMonth = `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(day)}`;
    if (isValidISODate(thisMonth) && thisMonth >= today) out.date = thisMonth;
    else {
      const n = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 1));
      const next = `${n.getUTCFullYear()}-${pad(n.getUTCMonth() + 1)}-${pad(day)}`;
      out.date = isValidISODate(next) ? next : null;
    }
  } else if (take(/\bnext month\b/)) {
    const d = parseISODate(today);
    out.approximate = toISODate(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))).slice(0, 7);
    out.ambiguous = true;
  } else if ((m = take(/\bnext year\b/))) {
    out.approximate = String(Number(today.slice(0, 4)) + 1);
    out.ambiguous = true;
  } else if ((m = take(new RegExp(`\\b(?:in|by|before|until)\\s+${MONTH_RE}\\b(?:\\s+(\\d{4}))?`)))) {
    const month = MONTHS[m[1]];
    let year = m[2] ? Number(m[2]) : Number(today.slice(0, 4));
    if (!m[2] && month < Number(today.slice(5, 7))) year += 1;
    out.approximate = `${year}-${pad(month)}`;
    out.ambiguous = true;
  }

  return out;
}
