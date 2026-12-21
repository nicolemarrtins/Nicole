import Link from "next/link";
import { loadPage } from "@/lib/page";
import { loadSnapshot } from "@/lib/snapshot";
import { whatAmIForgetting } from "@/lib/intelligence";
import { FindingList } from "@/components/FindingList";
import { PageTitle } from "@/components/Section";

export const dynamic = "force-dynamic";

export default async function Forgetting() {
  const { store, today, ctx, tz } = await loadPage();
  const snap = await loadSnapshot(store, today, tz);
  const findings = whatAmIForgetting(snap);
  return (
    <main>
      <Link href="/" className="label inline-block pt-3">← Home</Link>
      <PageTitle title="What am I forgetting?">
        <p className="mt-2 text-cocoa">
          {findings.length
            ? `I found ${findings.length} thing${findings.length > 1 ? "s" : ""} worth a look. Each says why.`
            : "Nothing slipping through the cracks right now."}
        </p>
      </PageTitle>
      <FindingList findings={findings} items={snap.items} ctx={ctx} />
      <p className="mt-10 text-xs leading-relaxed text-cocoa/80">
        Checked: overdue items, payments, renewals, deadlines, promises, waiting-fors, unconfirmed captures, projects
        and dated memories in Nicole OS. Email and calendar aren&apos;t connected yet, so they weren&apos;t checked.
      </p>
    </main>
  );
}
