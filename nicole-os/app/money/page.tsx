import { loadPage } from "@/lib/page";
import { loadSnapshot } from "@/lib/snapshot";
import { addDays } from "@/lib/dates";
import { formatMoney } from "@/lib/format";
import { moneyRadar, whenPhrase } from "@/lib/intelligence";
import { byUrgency } from "@/lib/views";
import { isOpen } from "@/lib/types";
import { ItemList } from "@/components/ItemList";
import { PageTitle, Section } from "@/components/Section";
import { BankSuggestions } from "@/components/BankSuggestions";
import { detectRecurring, matchPayments } from "@/lib/bank";
import { relativeLabel } from "@/lib/dates";

export const dynamic = "force-dynamic";

function sum(items: { amount: number | null; currency: string | null }[]): string | null {
  const t = new Map<string, number>();
  for (const i of items) if (i.amount != null) t.set(i.currency ?? "EUR", (t.get(i.currency ?? "EUR") ?? 0) + i.amount);
  return t.size ? [...t].map(([c, v]) => formatMoney(Math.round(v * 100) / 100, c)).join(" + ") : null;
}

export default async function Money() {
  const { store, today, ctx, tz } = await loadPage();
  const snap = await loadSnapshot(store, today, tz);
  const moneyArea = ctx.areas.find((a) => a.slug === "money");
  const items = snap.items
    .filter((i) => isOpen(i) && (["payment", "renewal"].includes(i.kind) || i.area_id === moneyArea?.id))
    .sort(byUrgency);
  const radar = moneyRadar(snap);
  const in7 = addDays(today, 7);
  const overdue = items.filter((i) => i.due_date && i.due_date < today);
  const dueToday = items.filter((i) => i.due_date === today);
  const week = items.filter((i) => i.due_date && i.due_date > today && i.due_date <= in7);
  // "Next two months" lists only what the large-payments and recurring sections haven't already shown.
  const shown = new Set([...radar.upcomingLarge, ...radar.recurring].map((i) => i.id));
  const later = items.filter((i) => i.due_date && i.due_date > in7 && i.due_date <= addDays(today, 60) && !shown.has(i.id));
  const undated = items.filter((i) => !i.due_date);
  const weekTotal = sum([...dueToday, ...week]);

  const bank = (await store.listIntegrations()).find((i) => i.provider === "open_banking" && i.status !== "not_connected");
  const txs = snap.transactions ?? [];
  const paid = matchPayments(snap.items, txs, today).map((m) => ({
    itemId: m.item.id, txId: m.tx.id, title: m.item.title, amount: m.item.amount!, currency: m.item.currency ?? m.tx.currency,
    reason: m.reason, sample: m.tx.is_mock,
  }));
  const recurring = detectRecurring(txs, snap.items, today).map((r) => ({
    key: r.key, merchant: r.merchant, name: r.name, amount: r.amount, currency: r.currency, recurrence: r.recurrence, count: r.count,
    next: r.next, nextLabel: whenPhrase(r.next, today), sample: txs.some((t) => r.txIds.includes(t.id) && t.is_mock),
  }));
  const recent = txs.slice(0, 8);

  return (
    <main>
      <PageTitle eyebrow="Money radar" title="Money" />

      <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border hairline bg-line">
        <div className="bg-ivory p-4">
          <p className="label">Next 7 days</p>
          <p className="mt-1 font-serif text-2xl text-choc">{weekTotal ?? "—"}</p>
          <p className="text-xs text-cocoa">{dueToday.length + week.length} payment{dueToday.length + week.length === 1 ? "" : "s"}</p>
        </div>
        <div className="bg-ivory p-4">
          <p className="label">Monthly commitments</p>
          <p className="mt-1 font-serif text-2xl text-choc">
            {radar.monthlyCommitments.length ? radar.monthlyCommitments.map((t) => formatMoney(t.total, t.currency)).join(" + ") : "—"}
          </p>
          <p className="text-xs text-cocoa">from {radar.recurring.length} recurring item{radar.recurring.length === 1 ? "" : "s"}</p>
        </div>
      </div>

      {(paid.length > 0 || recurring.length > 0) && (
        <Section title="From your bank — check these" count={paid.length + recurring.length} tone="sage">
          <BankSuggestions paid={paid} recurring={recurring} />
        </Section>
      )}

      {overdue.length > 0 && (
        <Section title="Overdue" count={overdue.length} tone="rose"><ItemList items={overdue} ctx={ctx} showArea={false} /></Section>
      )}
      {dueToday.length > 0 && (
        <Section title="Due today" count={dueToday.length} tone="rose"><ItemList items={dueToday} ctx={ctx} showArea={false} /></Section>
      )}
      <Section title="This week" count={week.length} tone="sage">
        <ItemList items={week} ctx={ctx} showArea={false} empty="Nothing else due in the next seven days." />
      </Section>
      {radar.upcomingLarge.length > 0 && (
        <Section title="Large payments ahead" count={radar.upcomingLarge.length} tone="gold">
          <ItemList items={radar.upcomingLarge} ctx={ctx} showArea={false} />
        </Section>
      )}
      {radar.recurring.length > 0 && (
        <Section title="Recurring & subscriptions" count={radar.recurring.length} tone="lavender">
          <ItemList items={radar.recurring} ctx={ctx} showArea={false} />
        </Section>
      )}
      {later.length > 0 && (
        <Section title="Next two months" count={later.length}><ItemList items={later} ctx={ctx} showArea={false} /></Section>
      )}
      {undated.length > 0 && (
        <Section title="No date yet" count={undated.length}><ItemList items={undated} ctx={ctx} showArea={false} /></Section>
      )}

      {recent.length > 0 && (
        <Section title="Recent transactions" tone="gold">
          <ul className="divide-y divide-line">
            {recent.map((t) => (
              <li key={t.id} className="flex items-baseline justify-between gap-3 py-2.5 text-[0.92rem]">
                <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
                  <span className="truncate text-choc">{t.merchant ?? "No description"}</span>
                  {t.is_mock && <span className="chip shrink-0 bg-gold-wash text-gold-deep">Sample</span>}
                </span>
                <span className="shrink-0 text-xs text-cocoa">{relativeLabel(t.booked_on, today)}</span>
                <span className={`w-20 shrink-0 text-right tabular-nums ${t.amount < 0 ? "text-choc" : "text-sage-deep"}`}>
                  {formatMoney(t.amount, t.currency)}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <section className="mt-10 rounded-2xl border border-dashed border-beige p-5 text-sm text-cocoa">
        <p className="label mb-1">{bank ? (bank.mode === "mock" ? "Bank · sample data (MOCK)" : "Bank connected") : "Bank not connected"}</p>
        {bank
          ? bank.mode === "mock"
            ? "These transactions are invented, to show how matching works. Remove them in Settings."
            : "Read-only, through a regulated Open Banking provider. Suggestions above only change anything when you tap them."
          : "Connect a bank in Settings to spot payments that have gone out and charges you aren't tracking. Until then, everything here comes from what you've captured."}{" "}
        Nicole OS organises your money information; it doesn&apos;t give financial advice.
      </section>
    </main>
  );
}
