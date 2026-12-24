import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { OPEN_STATUSES, type Area, type Capture, type Item, type Memory, type Project, type SyncImport } from "@/lib/types";
import { NotFoundError, type ItemFilter, type Store } from "./types";
import { supabaseAdmin, supabaseAdminConfigured } from "@/lib/supabaseAdmin";
import type {
  CalendarEvent, EmailRecord, Integration, NewEvent, NewEmail, NewTransaction, NotificationRecord, Provider,
  PushSubscriptionRecord, Transaction, TransactionPatch,
} from "@/lib/integrations/types";

/**
 * Production store. Normally uses the user's own session, so Postgres RLS enforces ownership.
 * The scheduled sync passes the service-role client instead; that's why every query also
 * filters by user_id explicitly rather than relying on RLS alone.
 */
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
    return this.check(await this.sb.from("areas").select("*").eq("user_id", this.userId).order("sort_order"), "Areas") as Area[];
  }

  async listProjects() {
    return this.check(await this.sb.from("projects").select("*").eq("user_id", this.userId).order("name"), "Projects") as Project[];
  }
  async getProject(id: string) {
    const r = await this.sb.from("projects").select("*").eq("user_id", this.userId).eq("id", id).maybeSingle();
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
    return this.check(await this.sb.from("projects").update(patch).eq("id", id).eq("user_id", this.userId).select().single(), "Project") as Project;
  }

  async listItems(f: ItemFilter = {}) {
    let q = this.sb.from("items").select("*").eq("user_id", this.userId);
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
    const r = await this.sb.from("items").select("*").eq("user_id", this.userId).eq("id", id).maybeSingle();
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
      this.check(await this.sb.from("items").update(patch).eq("id", id).eq("user_id", this.userId).select().single(), "Item") as Item,
    );
  }
  async deleteItem(id: string) {
    const r = await this.sb.from("items").delete().eq("id", id).eq("user_id", this.userId);
    if (r.error) throw new Error(r.error.message);
  }

  async listMemories(f: { areaId?: string; projectId?: string; limit?: number } = {}) {
    let q = this.sb.from("memories").select("*").eq("user_id", this.userId);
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
    const r = await this.sb.from("memories").delete().eq("id", id).eq("user_id", this.userId);
    if (r.error) throw new Error(r.error.message);
  }

  async listCaptures(f: { status?: Capture["status"][]; limit?: number } = {}) {
    let q = this.sb.from("captures").select("*").eq("user_id", this.userId);
    if (f.status) q = q.in("status", f.status);
    q = q.order("created_at", { ascending: false });
    if (f.limit) q = q.limit(f.limit);
    return this.check(await q, "Captures") as Capture[];
  }
  async getCapture(id: string) {
    const r = await this.sb.from("captures").select("*").eq("user_id", this.userId).eq("id", id).maybeSingle();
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
    return this.check(await this.sb.from("captures").update(patch).eq("id", id).eq("user_id", this.userId).select().single(), "Capture") as Capture;
  }

  // ───────────────────────── Phase 3: integrations ─────────────────────────

  private q<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
    if (res.error) throw new Error(`${what}: ${res.error.message}`);
    return res.data as T;
  }

  async listIntegrations() {
    return this.q(await this.sb.from("integrations")
      .select("provider,status,mode,account_label,scopes,last_synced_at,last_error,created_at")
      .eq("user_id", this.userId), "Integrations") as Integration[];
  }
  async saveIntegration(provider: Provider, patch: Partial<Omit<Integration, "provider" | "created_at">>) {
    return this.q(await this.sb.from("integrations")
      .upsert({ ...patch, provider, user_id: this.userId, updated_at: new Date().toISOString() }, { onConflict: "user_id,provider" })
      .select("provider,status,mode,account_label,scopes,last_synced_at,last_error,created_at").single(), "Integration") as Integration;
  }
  /** Tokens live in integration_secrets, which has no RLS policies: only the service role can touch it. */
  private secrets() {
    if (!supabaseAdminConfigured()) {
      throw new Error("Connecting accounts needs SUPABASE_SERVICE_ROLE_KEY on the server (tokens are kept where the browser can't reach them).");
    }
    return supabaseAdmin().from("integration_secrets");
  }
  async getSecret(provider: Provider) {
    const r = await this.secrets().select("token_encrypted").eq("user_id", this.userId).eq("provider", provider).maybeSingle();
    if (r.error) throw new Error(r.error.message);
    return (r.data?.token_encrypted as string | undefined) ?? null;
  }
  async setSecret(provider: Provider, encrypted: string | null) {
    const r = encrypted
      ? await this.secrets().upsert({ user_id: this.userId, provider, token_encrypted: encrypted, updated_at: new Date().toISOString() })
      : await this.secrets().delete().eq("user_id", this.userId).eq("provider", provider);
    if (r.error) throw new Error(r.error.message);
  }

  async listEvents(f: { from: string; to: string }) {
    const rows = this.q(await this.sb.from("events").select("*").eq("user_id", this.userId)
      .lt("starts_at", f.to).gte("starts_at", addHours(f.from, -24 * 14)).order("starts_at"), "Events") as CalendarEvent[];
    // Multi-day events that started earlier but are still running count too.
    return rows.filter((e) => (e.ends_at ?? e.starts_at) >= f.from);
  }
  async replaceEvents(w: { from: string; to: string }, events: NewEvent[], mock: boolean) {
    const existing = this.q(await this.sb.from("events").select("id,source_ref").eq("user_id", this.userId)
      .eq("is_mock", mock).gte("starts_at", w.from).lt("starts_at", w.to), "Events") as { id: string; source_ref: string }[];
    const incoming = new Set(events.map((e) => e.source_ref));
    const stale = existing.filter((e) => !incoming.has(e.source_ref)).map((e) => e.id);
    if (stale.length) this.q(await this.sb.from("events").delete().eq("user_id", this.userId).in("id", stale), "Events");
    if (events.length) {
      this.q(await this.sb.from("events").upsert(
        events.map((e) => ({ ...e, user_id: this.userId, source_type: "calendar" })),
        { onConflict: "user_id,source_type,source_ref" },
      ), "Events");
    }
    const known = new Set(existing.map((e) => e.source_ref));
    const added = events.filter((e) => !known.has(e.source_ref)).length;
    return { added, updated: events.length - added, removed: stale.length };
  }

  async listEmails(f: { decision?: EmailRecord["decision"][]; limit?: number } = {}) {
    let q = this.sb.from("email_items").select("id,gmail_id,subject,sender,received_at,decision,capture_id,item_id,is_mock,created_at")
      .eq("user_id", this.userId);
    if (f.decision) q = q.in("decision", f.decision);
    q = q.order("received_at", { ascending: false, nullsFirst: false });
    if (f.limit) q = q.limit(f.limit);
    return this.q(await q, "Emails") as EmailRecord[];
  }
  async knownEmailIds(ids: string[]) {
    if (!ids.length) return new Set<string>();
    const rows = this.q(await this.sb.from("email_items").select("gmail_id").eq("user_id", this.userId).in("gmail_id", ids), "Emails") as { gmail_id: string }[];
    return new Set(rows.map((r) => r.gmail_id));
  }
  async createEmail(e: NewEmail) {
    return this.q(await this.sb.from("email_items")
      .upsert({ ...e, user_id: this.userId }, { onConflict: "user_id,gmail_id", ignoreDuplicates: false })
      .select("id,gmail_id,subject,sender,received_at,decision,capture_id,item_id,is_mock,created_at").single(), "Email") as EmailRecord;
  }
  async updateEmailByCapture(captureId: string, patch: Partial<Pick<EmailRecord, "decision" | "item_id">>) {
    this.q(await this.sb.from("email_items").update(patch).eq("user_id", this.userId).eq("capture_id", captureId), "Email");
  }

  async listTransactions(f: { since?: string; limit?: number } = {}) {
    let q = this.sb.from("transactions").select("*").eq("user_id", this.userId);
    if (f.since) q = q.gte("booked_on", f.since);
    q = q.order("booked_on", { ascending: false });
    if (f.limit) q = q.limit(f.limit);
    return (this.q(await q, "Transactions") as Transaction[]).map((t) => ({ ...t, amount: Number(t.amount), currency: t.currency.trim() }));
  }
  async upsertTransactions(tx: NewTransaction[]) {
    if (!tx.length) return 0;
    const known = await this.sb.from("transactions").select("provider_ref").eq("user_id", this.userId)
      .in("provider_ref", tx.map((t) => t.provider_ref));
    const have = new Set(((known.data ?? []) as { provider_ref: string }[]).map((r) => r.provider_ref));
    this.q(await this.sb.from("transactions").upsert(tx.map((t) => ({ ...t, user_id: this.userId })), { onConflict: "user_id,provider_ref" }), "Transactions");
    return tx.filter((t) => !have.has(t.provider_ref)).length;
  }
  async updateTransaction(id: string, patch: TransactionPatch) {
    const t = this.check(await this.sb.from("transactions").update(patch).eq("user_id", this.userId).eq("id", id).select().single(), "Transaction") as Transaction;
    return { ...t, amount: Number(t.amount), currency: t.currency.trim() };
  }

  async deleteSyncedData(provider: Provider, onlyMock: boolean) {
    if (provider === "google_calendar") {
      let q = this.sb.from("events").delete().eq("user_id", this.userId);
      if (onlyMock) q = q.eq("is_mock", true);
      this.q(await q, "Events");
    }
    if (provider === "open_banking") {
      let q = this.sb.from("transactions").delete().eq("user_id", this.userId);
      if (onlyMock) q = q.eq("is_mock", true);
      this.q(await q, "Transactions");
    }
    if (provider === "gmail") {
      let pq = this.sb.from("email_items").select("capture_id").eq("user_id", this.userId).eq("decision", "pending");
      if (onlyMock) pq = pq.eq("is_mock", true);
      const pending = this.q(await pq, "Emails") as { capture_id: string | null }[];
      const ids = pending.map((p) => p.capture_id).filter((x): x is string => Boolean(x));
      if (ids.length) this.q(await this.sb.from("captures").delete().eq("user_id", this.userId).in("id", ids).neq("status", "processed"), "Captures");
      let dq = this.sb.from("email_items").delete().eq("user_id", this.userId);
      if (onlyMock) dq = dq.eq("is_mock", true);
      this.q(await dq, "Emails");
    }
  }

  async listPushSubscriptions() {
    return this.q(await this.sb.from("push_subscriptions").select("*").eq("user_id", this.userId), "Push") as PushSubscriptionRecord[];
  }
  async savePushSubscription(s: Omit<PushSubscriptionRecord, "id" | "created_at">) {
    this.q(await this.sb.from("push_subscriptions").upsert({ ...s, user_id: this.userId }, { onConflict: "user_id,endpoint" }), "Push");
  }
  async deletePushSubscription(endpoint: string) {
    this.q(await this.sb.from("push_subscriptions").delete().eq("user_id", this.userId).eq("endpoint", endpoint), "Push");
  }
  async claimNotification(n: NotificationRecord) {
    const r = await this.sb.from("notifications").insert({ ...n, user_id: this.userId, channel: "push", send_at: new Date().toISOString(), sent_at: new Date().toISOString() });
    if (!r.error) return true;
    if (r.error.code === "23505") return false; // unique (user_id, dedupe_key): already sent
    throw new Error(`Notification: ${r.error.message}`);
  }

  // ───────────────────────── Phase 4: Claude Sync imports ─────────────────────────

  async listImports(f: { limit?: number; fingerprint?: string } = {}) {
    let q = this.sb.from("imports").select("*").eq("user_id", this.userId);
    if (f.fingerprint) q = q.eq("fingerprint", f.fingerprint);
    q = q.order("created_at", { ascending: false });
    if (f.limit) q = q.limit(f.limit);
    return this.q(await q, "Imports") as SyncImport[];
  }
  async getImport(id: string) {
    const r = await this.sb.from("imports").select("*").eq("user_id", this.userId).eq("id", id).maybeSingle();
    if (r.error) throw new Error(r.error.message);
    return r.data as SyncImport | null;
  }
  async createImport(i: { raw_text: string; fingerprint: string; preview: unknown; project_id?: string | null }) {
    return this.check(await this.sb.from("imports").insert({ ...i, user_id: this.userId, status: "preview" }).select().single(), "Import") as SyncImport;
  }
  async updateImport(id: string, patch: Partial<Omit<SyncImport, "id" | "created_at" | "raw_text">>) {
    return this.check(await this.sb.from("imports").update(patch).eq("user_id", this.userId).eq("id", id).select().single(), "Import") as SyncImport;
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

function addHours(iso: string, h: number): string {
  return new Date(new Date(iso).getTime() + h * 3600_000).toISOString();
}
