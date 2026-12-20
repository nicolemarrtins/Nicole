import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { OPEN_STATUSES, type Area, type Capture, type Item, type Memory, type Project } from "@/lib/types";
import { NotFoundError, type ItemFilter, type Store } from "./types";

/** Production store. Uses the user's own session, so Postgres RLS enforces ownership. */
export class SupabaseStore implements Store {
  readonly mode = "supabase" as const;

  constructor(
    private sb: SupabaseClient,
    private userId: string,
    readonly userEmail: string | null,
  ) {}

  private check<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
    if (res.error) throw new Error(`${what}: ${res.error.message}`);
    if (res.data === null) throw new NotFoundError(what);
    return res.data;
  }

  async listAreas() {
    return this.check(await this.sb.from("areas").select("*").order("sort_order"), "Areas") as Area[];
  }

  async listProjects() {
    return this.check(await this.sb.from("projects").select("*").order("name"), "Projects") as Project[];
  }
  async getProject(id: string) {
    const r = await this.sb.from("projects").select("*").eq("id", id).maybeSingle();
    if (r.error) throw new Error(r.error.message);
    return r.data as Project | null;
  }
  async createProject(p: Parameters<Store["createProject"]>[0]) {
    return this.check(
      await this.sb.from("projects").insert({ ...p, user_id: this.userId }).select().single(),
      "Project",
    ) as Project;
  }
  async updateProject(id: string, patch: Parameters<Store["updateProject"]>[1]) {
    return this.check(await this.sb.from("projects").update(patch).eq("id", id).select().single(), "Project") as Project;
  }

  async listItems(f: ItemFilter = {}) {
    let q = this.sb.from("items").select("*");
    if (f.open) q = q.in("status", OPEN_STATUSES);
    if (f.status) q = q.in("status", f.status);
    if (f.areaId) q = q.eq("area_id", f.areaId);
    if (f.projectId) q = q.eq("project_id", f.projectId);
    if (f.sourceRef) q = q.eq("source_ref", f.sourceRef);
    if (f.completedSince) q = q.gte("completed_at", f.completedSince);
    q = q.order("due_date", { ascending: true, nullsFirst: false }).order("created_at", { ascending: false });
    if (f.limit) q = q.limit(f.limit);
    return (this.check(await q, "Items") as Item[]).map(normaliseItem);
  }
  async getItem(id: string) {
    const r = await this.sb.from("items").select("*").eq("id", id).maybeSingle();
    if (r.error) throw new Error(r.error.message);
    return r.data ? normaliseItem(r.data as Item) : null;
  }
  async createItem(i: Parameters<Store["createItem"]>[0]) {
    return normaliseItem(
      this.check(await this.sb.from("items").insert({ ...i, user_id: this.userId }).select().single(), "Item") as Item,
    );
  }
  async updateItem(id: string, patch: Parameters<Store["updateItem"]>[1]) {
    return normaliseItem(
      this.check(await this.sb.from("items").update(patch).eq("id", id).select().single(), "Item") as Item,
    );
  }
  async deleteItem(id: string) {
    const r = await this.sb.from("items").delete().eq("id", id);
    if (r.error) throw new Error(r.error.message);
  }

  async listMemories(f: { areaId?: string; projectId?: string; limit?: number } = {}) {
    let q = this.sb.from("memories").select("*");
    if (f.areaId) q = q.eq("area_id", f.areaId);
    if (f.projectId) q = q.eq("project_id", f.projectId);
    q = q.order("created_at", { ascending: false });
    if (f.limit) q = q.limit(f.limit);
    return this.check(await q, "Memories") as Memory[];
  }
  async createMemory(m: Parameters<Store["createMemory"]>[0]) {
    return this.check(
      await this.sb.from("memories").insert({ ...m, user_id: this.userId }).select().single(),
      "Memory",
    ) as Memory;
  }
  async deleteMemory(id: string) {
    const r = await this.sb.from("memories").delete().eq("id", id);
    if (r.error) throw new Error(r.error.message);
  }

  async listCaptures(f: { status?: Capture["status"][]; limit?: number } = {}) {
    let q = this.sb.from("captures").select("*");
    if (f.status) q = q.in("status", f.status);
    q = q.order("created_at", { ascending: false });
    if (f.limit) q = q.limit(f.limit);
    return this.check(await q, "Captures") as Capture[];
  }
  async getCapture(id: string) {
    const r = await this.sb.from("captures").select("*").eq("id", id).maybeSingle();
    if (r.error) throw new Error(r.error.message);
    return r.data as Capture | null;
  }
  async createCapture(c: Parameters<Store["createCapture"]>[0]) {
    return this.check(
      await this.sb.from("captures").insert({ ...c, user_id: this.userId }).select().single(),
      "Capture",
    ) as Capture;
  }
  async updateCapture(id: string, patch: Parameters<Store["updateCapture"]>[1]) {
    return this.check(await this.sb.from("captures").update(patch).eq("id", id).select().single(), "Capture") as Capture;
  }
}

/** Postgres returns time as HH:MM:SS; the app uses HH:MM. */
function normaliseItem(i: Item): Item {
  const out = { ...i };
  if (out.due_time && out.due_time.length > 5) out.due_time = out.due_time.slice(0, 5);
  if (out.amount !== null && out.amount !== undefined) out.amount = Number(out.amount); // numeric may arrive as string
  if (out.currency) out.currency = out.currency.trim();
  return out;
}
