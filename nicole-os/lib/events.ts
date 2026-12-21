import type { CalendarEvent, NewEvent } from "@/lib/integrations/types";

/** Calendar events: time-bound, shown beside tasks but never turned into to-dos. */

/** The local date (YYYY-MM-DD) of an instant in a timezone. */
export function localDate(iso: string, tz: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

export function localTime(iso: string, tz: string): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
}

/** First and last local day an event covers. All-day events store dates at midnight UTC, end exclusive. */
export function eventDays(e: Pick<CalendarEvent, "starts_at" | "ends_at" | "all_day">, tz: string): { first: string; last: string } {
  if (e.all_day) {
    const first = e.starts_at.slice(0, 10);
    const endEx = (e.ends_at ?? e.starts_at).slice(0, 10);
    const last = endEx > first ? new Date(Date.parse(`${endEx}T00:00:00Z`) - 86400_000).toISOString().slice(0, 10) : first;
    return { first, last };
  }
  const first = localDate(e.starts_at, tz);
  // An event ending exactly at midnight doesn't spill into the next day.
  const last = e.ends_at ? localDate(new Date(Date.parse(e.ends_at) - 60_000).toISOString(), tz) : first;
  return { first, last: last < first ? first : last };
}

export function eventOn(e: CalendarEvent, day: string, tz: string): boolean {
  const { first, last } = eventDays(e, tz);
  return first <= day && day <= last;
}

export function eventsOn(events: CalendarEvent[], day: string, tz: string): CalendarEvent[] {
  return events.filter((e) => eventOn(e, day, tz)).sort((a, b) => Number(b.all_day) - Number(a.all_day) || a.starts_at.localeCompare(b.starts_at));
}

export function eventTimeLabel(e: CalendarEvent, tz: string): string {
  if (e.all_day) return "All day";
  return e.ends_at ? `${localTime(e.starts_at, tz)}–${localTime(e.ends_at, tz)}` : localTime(e.starts_at, tz);
}

/** Map a Google Calendar event to ours. Cancelled events return null. */
export function fromGoogleEvent(
  ev: { id: string; status?: string; summary?: string; location?: string; htmlLink?: string; start?: { date?: string; dateTime?: string }; end?: { date?: string; dateTime?: string } },
  mock = false,
): NewEvent | null {
  if (ev.status === "cancelled" || !ev.start) return null;
  const allDay = Boolean(ev.start.date && !ev.start.dateTime);
  const start = allDay ? `${ev.start.date}T00:00:00.000Z` : ev.start.dateTime ? new Date(ev.start.dateTime).toISOString() : null;
  if (!start) return null;
  const endRaw = allDay ? (ev.end?.date ? `${ev.end.date}T00:00:00.000Z` : null) : ev.end?.dateTime ? new Date(ev.end.dateTime).toISOString() : null;
  return {
    title: (ev.summary ?? "").trim() || "(No title)",
    starts_at: start,
    ends_at: endRaw,
    all_day: allDay,
    location: ev.location?.trim() || null,
    html_link: ev.htmlLink ?? null,
    source_ref: ev.id,
    is_mock: mock,
  };
}
