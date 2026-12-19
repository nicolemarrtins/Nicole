import Link from "next/link";
import { loadPage } from "@/lib/page";
import { buildDashboard, byUrgency, isWaiting } from "@/lib/views";
import { addDays } from "@/lib/dates";
import { isOpen } from "@/lib/types";
import { ItemList } from "@/components/ItemList";
import { PageTitle, Section } from "@/components/Section";

export const dynamic = "force-dynamic";

const VIEWS = [
  { id: "today", label: "Today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "waiting", label: "Waiting" },
  { id: "someday", label: "No date" },
  { id: "done", label: "Done" },
] as const;
type View = (typeof VIEWS)[number]["id"];

export default async function Tasks({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const { view: v } = await searchParams;
  const view: View = (VIEWS.find((x) => x.id === v)?.id ?? "today") as View;
  const { store, today, ctx } = await loadPage();
  const items = await store.listItems({});
  const d = buildDashboard(items, today);
  const open = items.filter(isOpen);

  return (
    <main>
      <PageTitle eyebrow="Everything to do" title="Tasks" />
      <nav className="-mx-5 mt-5 flex gap-1.5 overflow-x-auto px-5 pb-1" aria-label="Views">
        {VIEWS.map((x) => (
          <Link
            key={x.id}
            href={`/tasks?view=${x.id}`}
            className={`chip shrink-0 px-3.5 py-2 text-[0.8rem] ${view === x.id ? "bg-choc text-ivory" : "bg-cream text-cocoa"}`}
          >
            {x.label}
          </Link>
        ))}
      </nav>

      {view === "today" && (
        <>
          {d.overdue.length > 0 && (
            <Section title="Overdue" count={d.overdue.length} tone="rose">
              <ItemList items={d.overdue} ctx={ctx} />
            </Section>
          )}
          <Section title="Today" count={d.today.length}>
            <ItemList items={d.today} ctx={ctx} empty="Nothing due today." />
          </Section>
          {d.followUpsDue.length > 0 && (
            <Section title="Follow up today" count={d.followUpsDue.length} tone="lavender">
              <ItemList items={d.followUpsDue} ctx={ctx} />
            </Section>
          )}
        </>
      )}

      {view === "upcoming" && (
        <>
          <Section title="Next 7 days" count={d.upcoming.length}>
            <ItemList items={d.upcoming} ctx={ctx} empty="Nothing in the next week." />
          </Section>
          <Section title="Later" tone="sage">
            <ItemList
              items={open.filter((i) => !isWaiting(i) && i.due_date && i.due_date > addDays(today, 7)).sort(byUrgency)}
              ctx={ctx}
              empty="Nothing scheduled further out."
            />
          </Section>
        </>
      )}

      {view === "waiting" && (
        <Section title="You are waiting for" count={d.waiting.length} tone="lavender">
          <ItemList items={d.waiting} ctx={ctx} empty="You're not waiting on anyone." />
        </Section>
      )}

      {view === "someday" && (
        <Section title="No date yet" count={d.undated.length} tone="sage">
          <ItemList items={d.undated} ctx={ctx} empty="Everything has a date." />
        </Section>
      )}

      {view === "done" && (
        <Section title="Recently completed">
          <ItemList
            items={items
              .filter((i) => i.status === "completed")
              .sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""))
              .slice(0, 50)}
            ctx={ctx}
            empty="Nothing completed yet."
          />
        </Section>
      )}
    </main>
  );
}
