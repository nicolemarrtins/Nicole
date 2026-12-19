import { loadPage } from "@/lib/page";
import { relativeLabel } from "@/lib/dates";
import { CaptureInbox } from "@/components/CaptureInbox";
import { MemoryList } from "@/components/MemoryList";
import { PageTitle, Section } from "@/components/Section";

export const dynamic = "force-dynamic";

export default async function AI() {
  const { store, today } = await loadPage();
  const [pending, recent, memories] = await Promise.all([
    store.listCaptures({ status: ["pending", "proposed", "failed"], limit: 50 }),
    store.listCaptures({ status: ["processed", "discarded"], limit: 25 }),
    store.listMemories({ limit: 100 }),
  ]);

  return (
    <main>
      <PageTitle eyebrow="Your external brain" title="Inbox & memory" />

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

      <section className="mt-9 rounded-2xl border border-dashed border-beige p-5 text-sm text-cocoa">
        <p className="label mb-1">Assistant · coming in phase 2</p>
        Ask “What am I forgetting?”, “What do I need to pay this week?” or “What did I promise for Automation?” and
        get answers from your own data, with sources. Daily briefing, evening check-in and weekly reset arrive with it.
      </section>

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
