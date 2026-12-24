import Link from "next/link";
import { notFound } from "next/navigation";
import { loadPage } from "@/lib/page";
import { byUrgency, isWaiting } from "@/lib/views";
import { isOpen } from "@/lib/types";
import { relativeLabel } from "@/lib/dates";
import { ItemList } from "@/components/ItemList";
import { MemoryList } from "@/components/MemoryList";
import { ProjectStatus, QuickAdd } from "@/components/QuickAdd";
import { PageTitle, Section } from "@/components/Section";

export const dynamic = "force-dynamic";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { store, ctx, today } = await loadPage();
  const project = await store.getProject(id);
  if (!project) notFound();
  const area = ctx.areas.find((a) => a.id === project.area_id);
  const [items, memories, imports] = await Promise.all([
    store.listItems({ projectId: id }), store.listMemories({ projectId: id }), store.listImports({ limit: 50 }),
  ]);
  const lastSync = imports.find((i) => i.status === "applied" && i.project_id === id) ??
    (items.some((i) => i.source_type === "claude_sync") ? imports.find((i) => i.status === "applied") : undefined);
  const open = items.filter(isOpen).sort(byUrgency);
  const actions = open.filter((i) => !isWaiting(i) && !["milestone", "risk", "decision"].includes(i.kind));
  const waiting = open.filter(isWaiting);
  const milestones = open.filter((i) => i.kind === "milestone");
  const risks = open.filter((i) => i.kind === "risk");
  const decisions = items.filter((i) => i.kind === "decision");
  const done = items.filter((i) => i.status === "completed");

  return (
    <main>
      <Link href={area ? `/areas/${area.slug}` : "/areas"} className="label inline-block pt-3">
        ← {area ? `${area.emoji} ${area.name}` : "Areas"}
      </Link>
      <PageTitle title={project.name}>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-cocoa">
          <ProjectStatus id={project.id} status={project.status} />
          {project.target_date && <span>Target {relativeLabel(project.target_date, today)}</span>}
          <span>{open.length} open · {done.length} done</span>
        </div>
        {project.description && <p className="mt-3 text-cocoa">{project.description}</p>}
        <p className="mt-3 text-[0.82rem] text-cocoa">
          {lastSync?.applied_at ? `Last Claude Sync ${relativeLabel(lastSync.applied_at.slice(0, 10), today)} · ` : ""}
          <Link href="/sync" className="font-semibold text-choc underline decoration-line underline-offset-4">Import a Claude Sync</Link>
        </p>
      </PageTitle>

      <Section title="Next actions" count={actions.length}>
        <ItemList items={actions} ctx={ctx} showArea={false} empty="No open actions." />
        <QuickAdd areaId={project.area_id} projectId={project.id} />
      </Section>
      {waiting.length > 0 && (
        <Section title="Waiting for" count={waiting.length} tone="lavender">
          <ItemList items={waiting} ctx={ctx} showArea={false} />
        </Section>
      )}
      {milestones.length > 0 && (
        <Section title="Milestones" count={milestones.length} tone="gold">
          <ItemList items={milestones} ctx={ctx} showArea={false} />
        </Section>
      )}
      {risks.length > 0 && (
        <Section title="Risks" count={risks.length} tone="rose">
          <ItemList items={risks} ctx={ctx} showArea={false} />
        </Section>
      )}
      {decisions.length > 0 && (
        <Section title="Decisions" count={decisions.length} tone="sage">
          <ItemList items={decisions} ctx={ctx} showArea={false} />
        </Section>
      )}
      {memories.length > 0 && (
        <Section title="Context" count={memories.length} tone="sage">
          <MemoryList memories={memories} today={today} />
        </Section>
      )}
    </main>
  );
}
