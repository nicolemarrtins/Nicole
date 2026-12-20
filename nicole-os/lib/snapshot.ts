import "server-only";
import type { Store } from "@/lib/store";
import type { Snapshot } from "@/lib/intelligence";

export async function loadSnapshot(store: Store, today: string): Promise<Snapshot> {
  const [items, memories, captures, projects, areas] = await Promise.all([
    store.listItems({}),
    store.listMemories({ limit: 300 }),
    store.listCaptures({ limit: 100 }),
    store.listProjects(),
    store.listAreas(),
  ]);
  return { today, items, memories, captures, projects, areas };
}
