import Link from "next/link";
import { longDateLabel, weekdayIndex } from "@/lib/dates";
import { loadPage } from "@/lib/page";
import { buildDashboard, greeting } from "@/lib/views";
import { ItemList } from "@/components/ItemList";
import { DevBadge, Section } from "@/components/Section";
import { AskCard, CaptureLine, RitualCard, StartHere } from "@/components/HomeActions";
import { InstallHint } from "@/components/AppStatus";
import { ChevronIcon, GearIcon } from "@/components/Icons";
import { EventList } from "@/components/EventList";
import { addDays } from "@/lib/dates";
import { eventsOn } from "@/lib/events";

export const dynamic = "force-dynamic";

export default async function Home() {
  const { store, today, hour, tz, ctx } = await loadPage();
  const [items, pendingCaptures, events, memories] = await Promise.all([
    store.listItems({}),
    store.listCaptures({ status: ["pending", "proposed", "failed"], limit: 20 }),
    store.listEvents({ from: `${addDays(today, -1)}T00:00:00.000Z`, to: `${addDays(today, 2)}T00:00:00.000Z` }),
    store.listMemories({ limit: 1 }),
  ]);
  const firstRun = items.length === 0 && memories.length === 0 && pendingCaptures.length === 0;
  const todaysEvents = eventsOn(events, today, tz);
  const fromEmail = pendingCaptures.filter((c) => c.source_type === "gmail").length;
  const fromYou = pendingCaptures.length - fromEmail;
  const d = buildDashboard(items, today);
  const attention = [...d.overdue, ...d.followUpsDue];
  // Each item appears once on Home, in the first section that claims it.
  const shown = new Set<string>();
  const claim = (list: typeof items, max = Infinity) => {
    const out = list.filter((i) => !shown.has(i.id)).slice(0, max);
    out.forEach((i) => shown.add(i.id));
    return out;
  };
  claim(attention);
  claim(d.today);
  const money = claim(d.money, 4);
  const waiting = claim(d.waiting, 4);
  const workArea = ctx.areas.find((a) => a.slug === "work");
  const work = workArea ? claim([...d.upcoming, ...d.undated].filter((i) => i.area_id === workArea.id), 4) : [];
  const upcoming = claim(d.upcoming, 6);

  const summary = [
    d.today.length ? `${d.today.length} for today` : todaysEvents.length ? "nothing due today" : "a clear day",
    todaysEvents.length ? `${todaysEvents.length} on your calendar` : null,
    attention.length ? `${attention.length} needing attention` : null,
    d.waiting.length ? `${d.waiting.length} waiting on others` : null,
  ].filter(Boolean);

  // Areas with something open, for a quiet overview line.
  const openByArea = ctx.areas
    .map((a) => ({ a, n: items.filter((i) => i.area_id === a.id && !["completed", "cancelled"].includes(i.status)).length }))
    .filter((x) => x.n > 0);

  return (
    <main>
      <div className="flex items-center justify-between pt-3">
        <p className="label">{longDateLabel(today)}</p>
        <div className="flex items-center gap-2">
          <DevBadge mode={store.mode} />
          <Link href="/settings" aria-label="Settings" className="rounded-full p-1.5 text-cocoa hover:bg-cream">
            <GearIcon className="h-5 w-5" />
          </Link>
        </div>
      </div>
      <h1 className="mt-3 font-serif text-[2.5rem] font-light leading-[1.05] tracking-[-0.015em] text-choc">
        {greeting(hour)},
        <br />
        <em className="font-normal italic text-rose-deep">Nicole</em>
      </h1>
      <p className="mt-3 text-[1.02rem] text-cocoa">
        {capitalise(summary.join(", "))}.
        {d.completedToday.length > 0 && <> {d.completedToday.length} done already.</>}
      </p>

      <CaptureLine />
      {firstRun ? <StartHere /> : <RitualCard hour={hour} weekday={weekdayIndex(today)} />}
      <InstallHint />

      {(attention.length > 0 || pendingCaptures.length > 0) && (
        <Section title="Needs attention" count={attention.length} tone="rose">
          <ItemList items={attention} ctx={ctx} />
          {pendingCaptures.length > 0 && (
            <Link href="/ai" className="flex items-center justify-between border-t hairline py-3 text-[0.95rem] text-choc">
              <span>
                {[
                  fromYou ? `${fromYou} capture${fromYou > 1 ? "s" : ""}` : null,
                  fromEmail ? `${fromEmail} email suggestion${fromEmail > 1 ? "s" : ""}` : null,
                ].filter(Boolean).join(" and ")}{" "}
                waiting for your review
              </span>
              <ChevronIcon className="h-4 w-4 text-cocoa" />
            </Link>
          )}
        </Section>
      )}

      <Section title="Today" count={d.today.length + todaysEvents.length} href="/tasks?view=today" tone="gold">
        <EventList events={todaysEvents} tz={tz} today={today} />
        {(d.today.length > 0 || !todaysEvents.length) && (
          <div className={todaysEvents.length ? "border-t hairline" : ""}>
            <ItemList items={d.today} ctx={ctx} empty="Nothing due today. Enjoy the space." />
          </div>
        )}
      </Section>

      {money.length > 0 && (
        <Section title="Money" count={d.money.length} href="/money" tone="sage">
          <ItemList items={money} ctx={ctx} showArea={false} />
        </Section>
      )}

      {waiting.length > 0 && (
        <Section title="Waiting for" count={d.waiting.length} href="/tasks?view=waiting" tone="lavender">
          <ItemList items={waiting} ctx={ctx} showArea={false} />
        </Section>
      )}

      {work.length > 0 && (
        <Section title="Work" href={`/areas/work`} tone="lavender">
          <ItemList items={work} ctx={ctx} showArea={false} />
        </Section>
      )}

      {upcoming.length > 0 && (
        <Section title="Also this week" count={upcoming.length} href="/tasks?view=upcoming" tone="gold">
          <ItemList items={upcoming} ctx={ctx} />
        </Section>
      )}

      {openByArea.length > 0 && (
        <Section title="Across your life" href="/areas">
          <ul className="mt-3 flex flex-wrap gap-2">
            {openByArea.map(({ a, n }) => (
              <li key={a.id}>
                <Link href={`/areas/${a.slug}`} className="chip border hairline bg-white/60 px-3 py-1.5 text-[0.8rem] text-choc">
                  {a.emoji} {a.name} <span className="text-cocoa">{n}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <AskCard />
    </main>
  );
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
