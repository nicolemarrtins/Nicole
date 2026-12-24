import "server-only";
import { addDays } from "@/lib/dates";
import type { Store } from "@/lib/store";
import type { Snapshot } from "@/lib/intelligence";

/** Everything the intelligence layer reads, for one user. Calendar and bank only if present. */
export async function loadSnapshot(store: Store, today: string, tz = "UTC"): Promise<Snapshot> {
  const [items, memories, captures, projects, areas, events, transactions, imports] = await Promise.all([
    store.listItems({}),
    store.listMemories({ limit: 300 }),
    store.listCaptures({ limit: 100 }),
    store.listProjects(),
    store.listAreas(),
    store.listEvents({ from: `${addDays(today, -1)}T00:00:00.000Z`, to: `${addDays(today, 15)}T00:00:00.000Z` }),
    store.listTransactions({ since: addDays(today, -120), limit: 600 }),
    store.listImports({ limit: 60 }),
  ]);
  return { today, items, memories, captures, projects, areas, events, transactions, tz, imports };
}
