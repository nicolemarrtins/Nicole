import Link from "next/link";
import { loadPage } from "@/lib/page";
import { isOpen } from "@/lib/types";
import { byUrgency, isWaiting } from "@/lib/views";
import { CheckIn } from "@/components/CheckIn";
import { PageTitle } from "@/components/Section";

export const dynamic = "force-dynamic";

export default async function CheckInPage() {
  const { store, today, ctx } = await loadPage();
  const items = await store.listItems({});
  // Planned for today (or already late), compared with what was actually completed today.
  const planned = items
    .filter((i) => isOpen(i) && !isWaiting(i) && i.due_date && i.due_date <= today)
    .sort(byUrgency);
  const done = items.filter((i) => i.status === "completed" && i.completed_at && i.completed_at.slice(0, 10) === today);
  return (
    <main>
      <Link href="/" className="label inline-block pt-3">← Home</Link>
      <PageTitle eyebrow="Evening check-in" title="How did today go?">
        <p className="mt-2 text-cocoa">
          {done.length ? `You finished ${done.length} thing${done.length > 1 ? "s" : ""} today. ` : ""}
          {planned.length ? `${planned.length} still open — tell me what happened.` : "Nothing left open for today."}
        </p>
      </PageTitle>
      <CheckIn planned={planned} done={done} ctx={ctx} />
    </main>
  );
}
