import { eventTimeLabel } from "@/lib/events";
import { relativeLabel } from "@/lib/dates";
import type { CalendarEvent } from "@/lib/integrations/types";

/** Calendar events: shown beside tasks, visibly different, never tickable. */
export function EventList({
  events, tz, today, showDay = false,
}: { events: CalendarEvent[]; tz: string; today: string; showDay?: boolean }) {
  if (!events.length) return null;
  return (
    <ul className="divide-y divide-line">
      {events.map((e) => (
        <li key={e.id} className="flex items-start gap-3.5 py-3">
          <span className="mt-1 w-[4.6rem] shrink-0 text-[0.8rem] tabular-nums leading-tight text-lavender-deep">
            {showDay && <span className="block text-[0.72rem] uppercase tracking-wide text-cocoa/80">{relativeLabel(dayOf(e, tz), today)}</span>}
            {eventTimeLabel(e, tz)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[1.02rem] leading-snug text-choc">{e.title}</p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-cocoa">
              <span>Calendar</span>
              {e.location && <><span className="text-cocoa/40">·</span><span className="truncate">{e.location}</span></>}
              {e.is_mock && <span className="chip bg-gold-wash text-gold">Sample</span>}
              {e.html_link && (
                <a href={e.html_link} target="_blank" rel="noopener noreferrer" className="underline decoration-line underline-offset-2">Open</a>
              )}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function dayOf(e: CalendarEvent, tz: string): string {
  if (e.all_day) return e.starts_at.slice(0, 10);
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(e.starts_at));
}
