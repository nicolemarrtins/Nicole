import Link from "next/link";
import { notFound } from "next/navigation";
import { loadPage } from "@/lib/page";
import { byUrgency } from "@/lib/views";
import { isOpen } from "@/lib/types";
import { ItemList } from "@/components/ItemList";
import { MemoryList } from "@/components/MemoryList";
import { NewProject, QuickAdd } from "@/components/QuickAdd";
import { ChevronIcon } from "@/components/Icons";
import { PageTitle, Section } from "@/components/Section";

export const dynamic = "force-dynamic";

export default async function AreaPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const { store, ctx } = await loadPage();
  const area = ctx.areas.find((a) => a.slug === slug);
  if (!area) notFound();
  const [items, projects, memories] = await Promise.all([
    store.listItems({ areaId: area.id }),
    store.listProjects(),
    store.listMemories({ areaId: area.id }),
  ]);
  const open = items.filter(isOpen).sort(byUrgency);
  const areaProjects = projects.filter((p) => p.area_id === area.id && p.status !== "archived");

  return (
    <main>
      <Link href="/areas" className="label inline-block pt-3">← Areas</Link>
      <PageTitle title={`${area.emoji}  ${area.name}`}>
        {area.slug === "work" && (
          <p className="mt-2 text-[0.88rem] text-cocoa">
            Work isn&apos;t connected to your employer&apos;s systems.{" "}
            <Link href="/sync" className="font-semibold text-choc underline decoration-line underline-offset-4">Import a Claude Project Sync</Link>
          </p>
        )}
      </PageTitle>

      <Section title="Open" count={open.length}>
        <ItemList items={open} ctx={ctx} showArea={false} empty={`Nothing open in ${area.name}.`} />
        <QuickAdd areaId={area.id} />
      </Section>

      <Section title="Projects" count={areaProjects.length} tone="lavender">
        <ul className="divide-y divide-line">
          {areaProjects.map((p) => {
            const n = items.filter((i) => i.project_id === p.id && isOpen(i)).length;
            return (
              <li key={p.id}>
                <Link href={`/projects/${p.id}`} className="flex items-center py-3.5">
                  <span className="flex-1">
                    <span className="block text-choc">{p.name}</span>
                    <span className="text-[0.8rem] text-cocoa">{n} open{p.status !== "active" ? ` · ${p.status}` : ""}</span>
                  </span>
                  <ChevronIcon className="h-4 w-4 text-cocoa/60" />
                </Link>
              </li>
            );
          })}
        </ul>
        <NewProject areaId={area.id} />
      </Section>

      {memories.length > 0 && (
        <Section title="Things to remember" count={memories.length} tone="sage">
          <MemoryList memories={memories} today={ctx.today} />
        </Section>
      )}
    </main>
  );
}
