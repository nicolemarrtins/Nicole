import { promises as fs } from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import {
  DEFAULT_AREAS, OPEN_STATUSES,
  type Area, type Capture, type Item, type Memory, type Project,
} from "@/lib/types";
import { NotFoundError, type ItemFilter, type Store } from "./types";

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
}
