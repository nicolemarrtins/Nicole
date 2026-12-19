import { loadPage } from "@/lib/page";
import { addDays } from "@/lib/dates";
import { byUrgency } from "@/lib/views";
import { isOpen } from "@/lib/types";
import { ItemList } from "@/components/ItemList";
import { PageTitle, Section } from "@/components/Section";

export const dynamic = "force-dynamic";

export default async function Money() {
  const { store, today, ctx } = await loadPage();
  const moneyArea = ctx.areas.find((a) => a.slug === "money");
  const items = (await store.listItems({ open: true }))
    .filter((i) => isOpen(i) && (["payment", "renewal"].includes(i.kind) || i.area_id === moneyArea?.id))
    .sort(byUrgency);
  const in7 = addDays(today, 7);
  const overdue = items.filter((i) => i.due_date && i.due_date < today);
  const week = items.filter((i) => i.due_date && i.due_date >= today && i.due_date <= in7);
  const later = items.filter((i) => i.due_date && i.due_date > in7);
  const undated = items.filter((i) => !i.due_date);

  return (
    <main>
      <PageTitle eyebrow="Money radar" title="Money">
        <p className="mt-2 text-cocoa">Payments, bills and renewals you&apos;ve captured.</p>
      </PageTitle>
      {overdue.length > 0 && (
        <Section title="Overdue" count={overdue.length} tone="rose">
          <ItemList items={overdue} ctx={ctx} showArea={false} />
        </Section>
      )}
      <Section title="Due this week" count={week.length} tone="sage">
        <ItemList items={week} ctx={ctx} showArea={false} empty="Nothing due in the next seven days." />
      </Section>
      {later.length > 0 && (
        <Section title="Later" count={later.length} tone="gold">
          <ItemList items={later} ctx={ctx} showArea={false} />
        </Section>
      )}
      {undated.length > 0 && (
        <Section title="No date yet" count={undated.length}>
          <ItemList items={undated} ctx={ctx} showArea={false} />
        </Section>
      )}
      <section className="mt-10 rounded-2xl border border-dashed border-beige p-5 text-sm text-cocoa">
        <p className="label mb-1">Coming in phase 2 & 3</p>
        Amounts and currencies, recurring payments and subscriptions, monthly commitments, and — once you connect
        it through a regulated Open Banking provider — balances and unusual transactions. Nothing here is connected
        to a bank yet.
      </section>
    </main>
  );
}
