import Link from "next/link";
import { EventList } from "@/components/EventList";
import { loadPage } from "@/lib/page";
import { loadSnapshot } from "@/lib/snapshot";
import { dailyBriefing } from "@/lib/intelligence";
import { formatMoney } from "@/lib/format";
import { greeting } from "@/lib/views";
import { longDateLabel } from "@/lib/dates";
import { ItemList } from "@/components/ItemList";
import { FindingList } from "@/components/FindingList";
import { Section } from "@/components/Section";

export const dynamic = "force-dynamic";

function Line({ emoji, label, value, muted }: { emoji: string; label: string; value: string; muted?: boolean }) {
  return (
    <li className="flex items-baseline gap-3 py-2.5">
      <span className="w-6 text-center">{emoji}</span>
      <span className="label w-28 shrink-0">{label}</span>
      <span className={`flex-1 ${muted ? "text-cocoa/70" : "text-choc"}`}>{value}</span>
    </li>
  );
}

const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

export default async function BriefingPage() {
  const { store, today, hour, ctx, tz } = await loadPage();
  const snap = await loadSnapshot(store, today, tz);
  const b = dailyBriefing(snap);
  const moneyToday = b.moneyToday.reduce((s, i) => s + (i.amount ?? 0), 0);
  const integrations = await store.listIntegrations();
  const on = (p: string) => integrations.some((i) => i.provider === p && i.status !== "not_connected");
  const emailSuggestions = snap.captures.filter((c) => c.source_type === "gmail" && c.status === "proposed").length;

  return (
    <main>
      <Link href="/" className="label inline-block pt-3">← Home</Link>
      <p className="label mt-4">{longDateLabel(today)}</p>
      <h1 className="mt-1 font-serif text-[2.2rem] font-light leading-tight text-choc">{greeting(hour)}, Nicole</h1>

      <ul className="mt-5 divide-y divide-line border-y hairline">
        <Line emoji="🔴" label="Attention" value={b.overdue.length ? plural(b.overdue.length, "overdue item") : "Nothing overdue"} muted={!b.overdue.length} />
        <Line emoji="✅" label="Today" value={b.today.length ? plural(b.today.length, "thing") : "Nothing due"} muted={!b.today.length} />
        <Line
          emoji="📅" label="Calendar"
          value={on("google_calendar") ? (b.events.length ? plural(b.events.length, "event") : "Nothing on") : "Not connected"}
          muted={!b.events.length}
        />
        <Line
          emoji="💰" label="Money"
          value={b.moneyToday.length ? `${plural(b.moneyToday.length, "payment")} due today${moneyToday ? ` · ${formatMoney(moneyToday, b.moneyToday[0].currency)}` : ""}` : b.moneyWeek.length ? `${plural(b.moneyWeek.length, "payment")} this week` : "Nothing due"}
          muted={!b.moneyToday.length && !b.moneyWeek.length}
        />
        <Line emoji="⏳" label="Waiting" value={b.followUps.length ? `${plural(b.followUps.length, "follow-up")} due` : "No follow-ups today"} muted={!b.followUps.length} />
        <Line
          emoji="💼" label="Work"
          value={[
            b.workUpdates.count ? `${plural(b.workUpdates.count, "imported project update")}${b.workUpdates.projects.length ? ` (${b.workUpdates.projects.join(", ")})` : ""}` : null,
            b.work.length ? `${plural(b.work.length, "item")} due in the next two days` : null,
          ].filter(Boolean).join(" · ") || "Quiet"}
          muted={!b.work.length && !b.workUpdates.count}
        />
        <Line
          emoji="📩" label="Email"
          value={on("gmail") ? (emailSuggestions ? `${plural(emailSuggestions, "suggestion")} to review` : "Nothing needs you") : "Not connected"}
          muted={!emailSuggestions}
        />
        {b.pendingCaptures - emailSuggestions > 0 && <Line emoji="📝" label="Inbox" value={`${plural(b.pendingCaptures - emailSuggestions, "capture")} to review`} />}
      </ul>

      {b.events.length > 0 && (
        <Section title="On your calendar" tone="lavender"><EventList events={b.events} tz={tz} today={today} /></Section>
      )}
      {b.overdue.length > 0 && (
        <Section title="Needs attention" tone="rose"><ItemList items={b.overdue} ctx={ctx} dense /></Section>
      )}
      {b.today.length > 0 && (
        <Section title="Today" tone="gold"><ItemList items={b.today} ctx={ctx} dense /></Section>
      )}
      {(b.moneyToday.length > 0 || b.moneyWeek.length > 0) && (
        <Section title="Money" tone="sage"><ItemList items={[...b.moneyToday, ...b.moneyWeek]} ctx={ctx} dense showArea={false} /></Section>
      )}
      {b.followUps.length > 0 && (
        <Section title="Follow up" tone="lavender"><ItemList items={b.followUps} ctx={ctx} dense showArea={false} /></Section>
      )}
      {b.dontForget && (
        <Section title="Don't forget" tone="lavender">
          <FindingList findings={[b.dontForget]} items={snap.items} ctx={ctx} grouped={false} />
        </Section>
      )}
    </main>
  );
}
