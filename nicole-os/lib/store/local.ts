import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  DEFAULT_AREAS, OPEN_STATUSES,
  type Area, type Capture, type Item, type Memory, type Project, type SyncImport,
} from "@/lib/types";
import { NotFoundError, type ItemFilter, type Store } from "./types";
import type {
  CalendarEvent, EmailRecord, Integration, NewEvent, NewEmail, NewTransaction, NotificationRecord, Provider,
  PushSubscriptionRecord, Transaction, TransactionPatch,
} from "@/lib/integrations/types";

/**
 * DEV MODE store: a single JSON file under .data/. No auth, one user.
 * For local development and tests only — never for real personal data in production.
 */

interface DB {
  areas: Area[];
  projects: Project[];
  items: Item[];
  memories: Memory[];
  captures: Capture[];
  // Phase 3 (absent in older dev files; see ext()).
  integrations?: Integration[];
  secrets?: { provider: Provider; token_encrypted: string }[];
  events?: CalendarEvent[];
  emails?: EmailRecord[];
  transactions?: Transaction[];
  push?: PushSubscriptionRecord[];
  notifications?: (NotificationRecord & { sent_at: string })[];
  imports?: SyncImport[];
}

/** Phase 3 collections, created on first use. */
function ext(db: DB) {
  db.integrations ??= []; db.secrets ??= []; db.events ??= []; db.emails ??= [];
  db.transactions ??= []; db.push ??= []; db.notifications ??= []; db.imports ??= [];
  return db as Required<DB>;
}

const DATA_DIR = process.env.NICOLE_DATA_DIR || path.join(process.cwd(), ".data");
const FILE = path.join(DATA_DIR, "dev-db.json");

// Serialise all writes in this process so concurrent requests can't clobber each other.
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => undefined);
  return run;
}

let initialising: Promise<void> | null = null;

async function load(): Promise<DB> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as DB;
  } catch (e: unknown) {
    if ((e as NodeJS.ErrnoException).code !== "ENOENT") throw e;
    // First run: create the file exactly once, even if many requests arrive together.
    initialising ??= save({
      areas: DEFAULT_AREAS.map((a, i) => ({ id: randomUUID(), ...a, sort_order: i + 1 })),
      projects: [], items: [], memories: [], captures: [],
    }).finally(() => {
      initialising = null;
    });
    await initialising;
    return JSON.parse(await fs.readFile(FILE, "utf8")) as DB;
  }
}

async function save(db: DB) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmp = `${FILE}.${randomUUID()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2));
  await fs.rename(tmp, FILE); // atomic replace: a crash never leaves a half-written file
}

const now = () => new Date().toISOString();

function itemDefaults(): Omit<Item, "id" | "title" | "created_at" | "updated_at"> {
  return {
    kind: "task", notes: null, area_id: null, project_id: null, due_date: null, due_time: null,
    priority: "medium", status: "planned", recurrence: null, amount: null, currency: null, waiting_on: null, requested_on: null,
    follow_up_on: null, promised_to: null, source_type: "manual", source_ref: null,
    source_text: null, capture_id: null, confidence: null, completed_at: null,
  };
}

export class LocalStore implements Store {
  readonly mode = "local" as const;
  readonly userEmail = null;

  async listAreas() {
    return (await load()).areas.sort((a, b) => a.sort_order - b.sort_order);
  }

  async listProjects() {
    return (await load()).projects.sort((a, b) => a.name.localeCompare(b.name));
  }
  async getProject(id: string) {
    return (await load()).projects.find((p) => p.id === id) ?? null;
  }
  createProject(p: Parameters<Store["createProject"]>[0]) {
    return serial(async () => {
      const db = await load();
      const t = now();
      const proj: Project = {
        id: randomUUID(), area_id: null, description: null, status: "active", target_date: null,
        ...p, created_at: t, updated_at: t,
      };
      db.projects.push(proj);
      await save(db);
      return proj;
    });
  }
  updateProject(id: string, patch: Parameters<Store["updateProject"]>[1]) {
    return serial(async () => {
      const db = await load();
      const p = db.projects.find((x) => x.id === id);
      if (!p) throw new NotFoundError("Project");
      Object.assign(p, patch, { updated_at: now() });
      await save(db);
      return p;
    });
  }

  async listItems(f: ItemFilter = {}) {
    let items = (await load()).items;
    if (f.open) items = items.filter((i) => OPEN_STATUSES.includes(i.status));
    if (f.status) items = items.filter((i) => f.status!.includes(i.status));
    if (f.areaId) items = items.filter((i) => i.area_id === f.areaId);
    if (f.projectId) items = items.filter((i) => i.project_id === f.projectId);
    if (f.sourceRef) items = items.filter((i) => i.source_ref === f.sourceRef);
    if (f.completedSince) items = items.filter((i) => i.completed_at && i.completed_at >= f.completedSince!);
    items = [...items].sort(
      (a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || b.created_at.localeCompare(a.created_at),
    );
    return f.limit ? items.slice(0, f.limit) : items;
  }
  async getItem(id: string) {
    return (await load()).items.find((i) => i.id === id) ?? null;
  }
  createItem(i: Parameters<Store["createItem"]>[0]) {
    return serial(async () => {
      const db = await load();
      const t = now();
      const item: Item = { id: randomUUID(), ...itemDefaults(), ...i, created_at: t, updated_at: t };
      db.items.push(item);
      await save(db);
      return item;
    });
  }
  updateItem(id: string, patch: Parameters<Store["updateItem"]>[1]) {
    return serial(async () => {
      const db = await load();
      const it = db.items.find((x) => x.id === id);
      if (!it) throw new NotFoundError("Item");
      Object.assign(it, patch, { updated_at: now() });
      await save(db);
      return it;
    });
  }
  deleteItem(id: string) {
    return serial(async () => {
      const db = await load();
      db.items = db.items.filter((x) => x.id !== id);
      for (const m of db.memories) if (m.related_item_id === id) m.related_item_id = null;
      await save(db);
    });
  }

  async listMemories(f: { areaId?: string; projectId?: string; limit?: number } = {}) {
    let m = (await load()).memories;
    if (f.areaId) m = m.filter((x) => x.area_id === f.areaId);
    if (f.projectId) m = m.filter((x) => x.project_id === f.projectId);
    m = [...m].sort((a, b) => b.created_at.localeCompare(a.created_at));
    return f.limit ? m.slice(0, f.limit) : m;
  }
  createMemory(m: Parameters<Store["createMemory"]>[0]) {
    return serial(async () => {
      const db = await load();
      const mem: Memory = {
        id: randomUUID(), area_id: null, project_id: null, related_item_id: null, relevant_on: null,
        source_type: "manual", source_text: null, capture_id: null, confidence: null,
        ...m, created_at: now(),
      };
      db.memories.push(mem);
      await save(db);
      return mem;
    });
  }
  deleteMemory(id: string) {
    return serial(async () => {
      const db = await load();
      db.memories = db.memories.filter((x) => x.id !== id);
      await save(db);
    });
  }

  async listCaptures(f: { status?: Capture["status"][]; limit?: number } = {}) {
    let c = (await load()).captures;
    if (f.status) c = c.filter((x) => f.status!.includes(x.status));
    c = [...c].sort((a, b) => b.created_at.localeCompare(a.created_at));
    return f.limit ? c.slice(0, f.limit) : c;
  }
  async getCapture(id: string) {
    return (await load()).captures.find((c) => c.id === id) ?? null;
  }
  createCapture(c: Parameters<Store["createCapture"]>[0]) {
    return serial(async () => {
      const db = await load();
      const cap: Capture = {
        id: randomUUID(), raw_text: c.raw_text, source_type: c.source_type ?? "manual",
        source_ref: c.source_ref ?? null, status: "pending", engine: null, extraction: null,
        error: null, created_at: now(), processed_at: null,
      };
      db.captures.push(cap);
      await save(db);
      return cap;
    });
  }
  updateCapture(id: string, patch: Parameters<Store["updateCapture"]>[1]) {
    return serial(async () => {
      const db = await load();
      const c = db.captures.find((x) => x.id === id);
      if (!c) throw new NotFoundError("Capture");
      Object.assign(c, patch);
      await save(db);
      return c;
    });
  }

  // ───────────────────────── Phase 3: integrations ─────────────────────────

  async listIntegrations() {
    return ext(await load()).integrations;
  }
  saveIntegration(provider: Provider, patch: Partial<Omit<Integration, "provider" | "created_at">>) {
    return serial(async () => {
      const db = ext(await load());
      let row = db.integrations.find((i) => i.provider === provider);
      if (!row) {
        row = {
          provider, status: "not_connected", mode: "live", account_label: null, scopes: null,
          last_synced_at: null, last_error: null, created_at: now(),
        };
        db.integrations.push(row);
      }
      Object.assign(row, patch);
      await save(db);
      return row;
    });
  }
  async getSecret(provider: Provider) {
    return ext(await load()).secrets.find((s) => s.provider === provider)?.token_encrypted ?? null;
  }
  setSecret(provider: Provider, encrypted: string | null) {
    return serial(async () => {
      const db = ext(await load());
      db.secrets = db.secrets.filter((s) => s.provider !== provider);
      if (encrypted) db.secrets.push({ provider, token_encrypted: encrypted });
      await save(db);
    });
  }

  async listEvents(f: { from: string; to: string }) {
    return ext(await load()).events
      .filter((e) => e.starts_at < f.to && (e.ends_at ?? e.starts_at) >= f.from)
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  }
  replaceEvents(w: { from: string; to: string }, events: NewEvent[], mock: boolean) {
    return serial(async () => {
      const db = ext(await load());
      const incoming = new Map(events.map((e) => [e.source_ref, e]));
      let added = 0, updated = 0, removed = 0;
      db.events = db.events.filter((e) => {
        const inWindow = e.is_mock === mock && e.starts_at >= w.from && e.starts_at < w.to;
        if (inWindow && !incoming.has(e.source_ref)) { removed++; return false; }
        return true;
      });
      for (const e of events) {
        const cur = db.events.find((x) => x.source_ref === e.source_ref);
        if (cur) { Object.assign(cur, e); updated++; }
        else { db.events.push({ id: randomUUID(), ...e, created_at: now() }); added++; }
      }
      await save(db);
      return { added, updated, removed };
    });
  }

  async listEmails(f: { decision?: EmailRecord["decision"][]; limit?: number } = {}) {
    let e = ext(await load()).emails;
    if (f.decision) e = e.filter((x) => f.decision!.includes(x.decision));
    e = [...e].sort((a, b) => (b.received_at ?? b.created_at).localeCompare(a.received_at ?? a.created_at));
    return f.limit ? e.slice(0, f.limit) : e;
  }
  async knownEmailIds(ids: string[]) {
    const known = new Set(ext(await load()).emails.map((e) => e.gmail_id));
    return new Set(ids.filter((i) => known.has(i)));
  }
  createEmail(e: NewEmail) {
    return serial(async () => {
      const db = ext(await load());
      const existing = db.emails.find((x) => x.gmail_id === e.gmail_id);
      if (existing) return existing;
      const rec: EmailRecord = { id: randomUUID(), ...e, created_at: now() };
      db.emails.push(rec);
      await save(db);
      return rec;
    });
  }
  updateEmailByCapture(captureId: string, patch: Partial<Pick<EmailRecord, "decision" | "item_id">>) {
    return serial(async () => {
      const db = ext(await load());
      for (const e of db.emails) if (e.capture_id === captureId) Object.assign(e, patch);
      await save(db);
    });
  }

  async listTransactions(f: { since?: string; limit?: number } = {}) {
    let t = ext(await load()).transactions;
    if (f.since) t = t.filter((x) => x.booked_on >= f.since!);
    t = [...t].sort((a, b) => b.booked_on.localeCompare(a.booked_on));
    return f.limit ? t.slice(0, f.limit) : t;
  }
  upsertTransactions(tx: NewTransaction[]) {
    return serial(async () => {
      const db = ext(await load());
      let added = 0;
      for (const t of tx) {
        const cur = db.transactions.find((x) => x.provider_ref === t.provider_ref);
        if (cur) Object.assign(cur, t);
        else {
          db.transactions.push({
            id: randomUUID(), ...t, matched_item_id: null, match_state: null, recurring_dismissed: false, created_at: now(),
          });
          added++;
        }
      }
      await save(db);
      return added;
    });
  }
  updateTransaction(id: string, patch: TransactionPatch) {
    return serial(async () => {
      const db = ext(await load());
      const t = db.transactions.find((x) => x.id === id);
      if (!t) throw new NotFoundError("Transaction");
      Object.assign(t, patch);
      await save(db);
      return t;
    });
  }

  deleteSyncedData(provider: Provider, onlyMock: boolean) {
    return serial(async () => {
      const db = ext(await load());
      const hit = (x: { is_mock: boolean }) => !onlyMock || x.is_mock;
      if (provider === "google_calendar") db.events = db.events.filter((e) => !hit(e));
      if (provider === "open_banking") db.transactions = db.transactions.filter((t) => !hit(t));
      if (provider === "gmail") {
        const gone = db.emails.filter(hit);
        const captureIds = new Set(gone.filter((e) => e.decision === "pending").map((e) => e.capture_id));
        db.captures = db.captures.filter((c) => !(captureIds.has(c.id) && c.status !== "processed"));
        db.emails = db.emails.filter((e) => !hit(e));
      }
      await save(db);
    });
  }

  async listPushSubscriptions() {
    return ext(await load()).push;
  }
  savePushSubscription(s: Omit<PushSubscriptionRecord, "id" | "created_at">) {
    return serial(async () => {
      const db = ext(await load());
      db.push = db.push.filter((p) => p.endpoint !== s.endpoint);
      db.push.push({ id: randomUUID(), ...s, created_at: now() });
      await save(db);
    });
  }
  deletePushSubscription(endpoint: string) {
    return serial(async () => {
      const db = ext(await load());
      db.push = db.push.filter((p) => p.endpoint !== endpoint);
      await save(db);
    });
  }
  claimNotification(n: NotificationRecord) {
    return serial(async () => {
      const db = ext(await load());
      if (db.notifications.some((x) => x.dedupe_key === n.dedupe_key)) return false;
      db.notifications.push({ ...n, sent_at: now() });
      await save(db);
      return true;
    });
  }

  // ───────────────────────── Phase 4: Claude Sync imports ─────────────────────────

  async listImports(f: { limit?: number; fingerprint?: string } = {}) {
    let list = ext(await load()).imports;
    if (f.fingerprint) list = list.filter((i) => i.fingerprint === f.fingerprint);
    list = [...list].sort((a, b) => b.created_at.localeCompare(a.created_at));
    return f.limit ? list.slice(0, f.limit) : list;
  }
  async getImport(id: string) {
    return ext(await load()).imports.find((i) => i.id === id) ?? null;
  }
  createImport(i: { raw_text: string; fingerprint: string; preview: unknown; project_id?: string | null }) {
    return serial(async () => {
      const db = ext(await load());
      const rec: SyncImport = {
        id: randomUUID(), project_id: i.project_id ?? null, raw_text: i.raw_text, fingerprint: i.fingerprint,
        preview: i.preview, status: "preview", result: null, created_at: now(), applied_at: null,
      };
      db.imports.push(rec);
      await save(db);
      return rec;
    });
  }
  updateImport(id: string, patch: Partial<Omit<SyncImport, "id" | "created_at" | "raw_text">>) {
    return serial(async () => {
      const db = ext(await load());
      const rec = db.imports.find((x) => x.id === id);
      if (!rec) throw new NotFoundError("Import");
      Object.assign(rec, patch);
      await save(db);
      return rec;
    });
  }
}
