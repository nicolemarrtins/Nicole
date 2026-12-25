import { Suspense } from "react";
import Link from "next/link";
import { loadPage } from "@/lib/page";
import { PageTitle, Section } from "@/components/Section";
import { CopyPrompt, SyncImport } from "@/components/SyncImport";
import { SYNC_PROMPT } from "@/lib/sync/format";

export const dynamic = "force-dynamic";

export default async function SyncPage() {
  const { store, today } = await loadPage();
  const [history, projects] = await Promise.all([store.listImports({ limit: 12 }), store.listProjects()]);
  const projectName = (id: string | null) => projects.find((p) => p.id === id)?.name ?? null;

  return (
    <main>
      <PageTitle eyebrow="Work" title="Claude Project Sync">
        <p className="mt-2 text-[0.95rem] leading-relaxed text-cocoa">
          Bring what you worked out in a Claude project into Nicole OS — without connecting anything to your employer&apos;s systems.
        </p>
      </PageTitle>

      <ol className="mt-6 space-y-2 text-[0.92rem] leading-relaxed text-choc">
        <li><span className="font-serif text-gold-deep">1.</span> In your Claude project, paste the Sync prompt at the end of a conversation.</li>
        <li><span className="font-serif text-gold-deep">2.</span> Copy Claude&apos;s answer and paste it below (or into quick capture).</li>
        <li><span className="font-serif text-gold-deep">3.</span> Check the preview. Duplicates are recognised; nothing is added until you confirm.</li>
      </ol>

      <div className="mt-5"><CopyPrompt prompt={SYNC_PROMPT} /></div>

      <Suspense fallback={<div className="shimmer mt-5 h-56 rounded-xl" />}>
        <SyncImport today={today} />
      </Suspense>

      <Section title="Sync history" count={history.length} tone="lavender">
        {history.length === 0 ? (
          <p className="py-4 text-[0.9rem] text-cocoa">No syncs yet. Your first one will appear here.</p>
        ) : (
          <ul className="divide-y divide-line">
            {history.map((h) => {
              const r = h.result;
              const summary = h.status === "applied" && r
                ? [r.created && `${r.created} added`, r.updated && `${r.updated} updated`, r.completed && `${r.completed} done`, r.memories && `${r.memories} remembered`].filter(Boolean).join(" · ") || "nothing new"
                : h.status === "discarded" ? "discarded — nothing added" : "previewed, not added";
              const planned = (h.preview as { plan?: { projects?: { name: string }[] } } | null)?.plan?.projects?.map((p) => p.name) ?? [];
              const name = projectName(h.project_id) ?? (planned.join(" · ") || h.raw_text.trim().split("\n")[0].slice(0, 60));
              return (
                <li key={h.id} className="py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-choc">
                      {h.project_id ? <Link href={`/projects/${h.project_id}`} className="underline decoration-line underline-offset-4">{name}</Link> : name || "Sync"}
                    </span>
                    <span className="shrink-0 text-xs text-cocoa">{new Date(h.created_at).toLocaleDateString("en-IE", { day: "numeric", month: "short" })}</span>
                  </div>
                  <p className="mt-0.5 text-[0.8rem] text-cocoa">{summary}</p>
                  <details className="mt-1 text-[0.78rem] text-cocoa">
                    <summary className="cursor-pointer">Original text</summary>
                    <pre className="mt-1 max-h-60 overflow-auto whitespace-pre-wrap rounded-lg bg-cream/60 p-2 font-mono text-[0.75rem]">{h.raw_text}</pre>
                  </details>
                </li>
              );
            })}
          </ul>
        )}
      </Section>
    </main>
  );
}
