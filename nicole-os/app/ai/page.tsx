import { loadPage } from "@/lib/page";
import { relativeLabel } from "@/lib/dates";
import { CaptureInbox } from "@/components/CaptureInbox";
import { Assistant } from "@/components/Assistant";
import Link from "next/link";
import { MemoryList } from "@/components/MemoryList";
import { PageTitle, Section } from "@/components/Section";

export const dynamic = "force-dynamic";

export default async function AI({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const { store, today } = await loadPage();
  const [pending, recent, memories] = await Promise.all([
    store.listCaptures({ status: ["pending", "proposed", "failed"], limit: 50 }),
    store.listCaptures({ status: ["processed", "discarded"], limit: 25 }),
    store.listMemories({ limit: 100 }),
  ]);

  return (
    <main>
      <PageTitle eyebrow="Your external brain" title="Ask Nicole OS" />
      <Assistant initialQuestion={q?.slice(0, 500)} />

      <nav className="mt-8 grid grid-cols-2 gap-2 text-sm">
        {[
          ["/forgetting", "What am I forgetting?"],
          ["/briefing", "Daily briefing"],
          ["/checkin", "Evening check-in"],
          ["/week", "Weekly reset"],
          ["/sync", "Claude Project Sync"],
        ].map(([href, label]) => (
          <Link key={href} href={href} className="rounded-xl bg-cream/80 px-4 py-3 font-semibold text-choc">{label}</Link>
        ))}
      </nav>

      <Section title="Waiting for your review" count={pending.length} tone="rose">
        <CaptureInbox captures={pending} />
      </Section>

      <Section title="Things to remember" count={memories.length} tone="sage">
        {memories.length ? (
          <MemoryList memories={memories} today={today} />
        ) : (
          <p className="py-3 font-serif italic text-cocoa/80">
            Facts you capture (“my mortgage fixed rate ends in May 2027”) live here, separate from tasks.
          </p>
        )}
      </Section>


      {recent.length > 0 && (
        <Section title="Capture history">
          <ul className="divide-y divide-line">
            {recent.map((c) => (
              <li key={c.id} className="py-3">
                <p className="font-serif text-[1rem] leading-snug text-choc">“{c.raw_text}”</p>
                <p className="mt-0.5 text-[0.75rem] text-cocoa">
                  {relativeLabel(c.created_at.slice(0, 10), today)} · {c.status === "processed" ? "Saved" : "Discarded"}
                  {c.engine ? ` · ${c.engine === "claude" ? "Claude" : "rules"}` : ""}
                  {c.source_type === "voice" ? " · voice" : ""}
                </p>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </main>
  );
}
