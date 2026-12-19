import Link from "next/link";
import { loadPage } from "@/lib/page";
import { isOpen } from "@/lib/types";
import { ChevronIcon } from "@/components/Icons";
import { PageTitle } from "@/components/Section";

export const dynamic = "force-dynamic";

export default async function Areas() {
  const { store, today } = await loadPage();
  const [areas, items, projects] = await Promise.all([store.listAreas(), store.listItems({ open: true }), store.listProjects()]);
  return (
    <main>
      <PageTitle eyebrow="Your life" title="Areas" />
      <ul className="mt-6 divide-y divide-line border-y hairline">
        {areas.map((a) => {
          const open = items.filter((i) => i.area_id === a.id && isOpen(i));
          const late = open.filter((i) => i.due_date && i.due_date < today).length;
          const proj = projects.filter((p) => p.area_id === a.id && p.status === "active").length;
          return (
            <li key={a.id}>
              <Link href={`/areas/${a.slug}`} className="flex items-center gap-4 py-4">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-cream text-xl">{a.emoji}</span>
                <span className="flex-1">
                  <span className="block font-serif text-xl text-choc">{a.name}</span>
                  <span className="text-[0.8rem] text-cocoa">
                    {open.length ? `${open.length} open` : "Nothing open"}
                    {proj ? ` · ${proj} project${proj > 1 ? "s" : ""}` : ""}
                    {late ? <span className="text-rose-deep"> · {late} overdue</span> : null}
                  </span>
                </span>
                <ChevronIcon className="h-4 w-4 text-cocoa/60" />
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
