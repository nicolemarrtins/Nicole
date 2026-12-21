import Link from "next/link";
import { EventList } from "@/components/EventList";
import { addDays } from "@/lib/dates";
import { eventDays } from "@/lib/events";
import { loadPage } from "@/lib/page";
import { loadSnapshot } from "@/lib/snapshot";
import { weeklyReset } from "@/lib/intelligence";
import { formatMoney } from "@/lib/format";
import { ItemList } from "@/components/ItemList";
import { FindingList } from "@/components/FindingList";
import { PageTitle, Section } from "@/components/Section";

export const dynamic = "force-dynamic";

export default async function Week() {
  const { store, today, ctx, tz } = await loadPage();
  const snap = await loadSnapshot(store, today, tz);
  const w = weeklyReset(snap);
  const weekEnd = addDays(today, 7);
  const events = (snap.events ?? []).filter((e) => {
    const d = eventDays(e, tz);
    return d.last >= today && d.first <= weekEnd;
  });
  const empty = !w.mustDo.length && !w.important.length && !w.money.length && !w.work.length && !w.personal.length;
  return (
    <main>
      <Link href="/" className="label inline-block pt-3">← Home</Link>
      <PageTitle eyebrow="Weekly reset" title="Your week ahead">
        <p className="mt-2 text-cocoa">
          {w.doneLastWeek ? `${w.doneLastWeek} done in the last seven days. ` : ""}
          {empty ? "Nothing dated for the next seven days." : "Here's what the next seven days hold."}
        </p>
      </PageTitle>
      {events.length > 0 && (
        <Section title="On your calendar" count={events.length} tone="lavender"><EventList events={events} tz={tz} today={today} showDay /></Section>
      )}
      {w.mustDo.length > 0 && <Section title="Must do" count={w.mustDo.length} tone="rose"><ItemList items={w.mustDo} ctx={ctx} dense /></Section>}
      {w.important.length > 0 && <Section title="Important" count={w.important.length} tone="gold"><ItemList items={w.important} ctx={ctx} dense /></Section>}
      {w.money.length > 0 && (
        <Section title="Money" count={w.money.length} tone="sage">
          {w.moneyTotals.length > 0 && (
            <p className="pt-3 text-sm text-cocoa">
              Known amounts due in the next 14 days: {w.moneyTotals.map((t) => formatMoney(t.total, t.currency)).join(" + ")}
            </p>
          )}
          <ItemList items={w.money} ctx={ctx} dense showArea={false} />
        </Section>
      )}
      {w.work.length > 0 && <Section title="Work" count={w.work.length} tone="lavender"><ItemList items={w.work} ctx={ctx} dense showArea={false} /></Section>}
      {w.personal.length > 0 && <Section title="Personal" count={w.personal.length} tone="rose"><ItemList items={w.personal} ctx={ctx} dense /></Section>}
      {w.waiting.length > 0 && <Section title="Waiting for" count={w.waiting.length} tone="lavender"><ItemList items={w.waiting} ctx={ctx} dense showArea={false} /></Section>}
      {w.renewals.length > 0 && <Section title="Renewals coming up" count={w.renewals.length} tone="gold"><ItemList items={w.renewals} ctx={ctx} dense showArea={false} /></Section>}
      {w.stalledProjects.length > 0 && (
        <Section title="Projects without a next step" tone="sage">
          <ul className="divide-y divide-line">
            {w.stalledProjects.map((p) => (
              <li key={p.id}><Link href={`/projects/${p.id}`} className="block py-3 text-choc">{p.name}</Link></li>
            ))}
          </ul>
        </Section>
      )}
      {w.dontForget.length > 0 && (
        <Section title="Don't forget" tone="lavender">
          <FindingList findings={w.dontForget} items={snap.items} ctx={ctx} grouped={false} />
        </Section>
      )}
    </main>
  );
}
