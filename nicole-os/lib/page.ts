import "server-only";
import { redirect } from "next/navigation";
import { AuthRequiredError, getStore, getToday, type Store } from "@/lib/store";
import type { ListContext } from "@/components/ItemList";

/** Common data for server pages. Redirects to /login when signed out. */
export async function loadPage(): Promise<{
  store: Store;
  today: string;
  hour: number;
  ctx: ListContext;
}> {
  let store: Store;
  try {
    store = await getStore();
  } catch (e) {
    if (e instanceof AuthRequiredError) redirect("/login");
    throw e;
  }
  const [{ today, hour }, areas, projects] = await Promise.all([getToday(), store.listAreas(), store.listProjects()]);
  return {
    store,
    today,
    hour,
    ctx: { today, areas, projects: projects.map((p) => ({ id: p.id, name: p.name })) },
  };
}
