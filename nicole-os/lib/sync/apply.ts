import { updateItemWithEffects } from "@/lib/itemActions";
import type { Store } from "@/lib/store/types";
import type { AreaSlug, ItemKind, ItemPatch, SyncImport } from "@/lib/types";
import { parseSync, syncFingerprint } from "./parse";
import { planSync, type PlanRow, type SyncPlan } from "./plan";

export const MAX_SYNC_CHARS = 60_000;

export interface SyncPreview {
  plan: SyncPlan;
  recognised: boolean;
  /** The same text was imported before. */
  duplicateOf: { id: string; applied_at: string } | null;
}

async function currentPlan(store: Store, text: string, today: string) {
  const [items, memories, projects, areas] = await Promise.all([
    store.listItems({}), store.listMemories({ limit: 500 }), store.listProjects(), store.listAreas(),
  ]);
  const areaSlugById = Object.fromEntries(areas.map((a) => [a.id, a.slug])) as Record<string, AreaSlug>;
  const parsed = parseSync(text, today);
  return { parsed, plan: planSync(parsed, { items, memories, projects, areaSlugById }), areas };
}

/** Parse, plan, and keep the paste verbatim as an import in "preview" state. Nothing else changes. */
export async function previewSync(store: Store, text: string, today: string): Promise<{ imp: SyncImport; preview: SyncPreview }> {
  const { parsed, plan } = await currentPlan(store, text, today);
  const fingerprint = syncFingerprint(text);
  const before = (await store.listImports({ fingerprint })).find((i) => i.status === "applied");
  const preview: SyncPreview = {
    plan, recognised: parsed.recognised,
    duplicateOf: before?.applied_at ? { id: before.id, applied_at: before.applied_at } : null,
  };
  const imp = await store.createImport({ raw_text: text, fingerprint, preview });
  return { imp, preview };
}

export interface SyncResult {
  created: number;
  updated: number;
  completed: number;
  memories: number;
  projects: number;
}

/**
 * Apply the rows Nicole kept ticked. The plan is recomputed against the latest data first,
 * so a row that has since become "already in Nicole OS" does nothing.
 */
export async function applySync(store: Store, imp: SyncImport, include: string[], today: string): Promise<SyncResult> {
  const keep = new Set(include);
  const { plan, areas } = await currentPlan(store, imp.raw_text, today);
  const areaId = (slug: AreaSlug) => areas.find((a) => a.slug === slug)?.id ?? null;
  const result: SyncResult = { created: 0, updated: 0, completed: 0, memories: 0, projects: 0 };
  const stamp = `Claude Sync ${today}`;

  // Projects: create only those that something kept will live in.
  const projectIds = new Map<string, string>();
  for (const p of plan.projects) {
    if (p.existingId) { projectIds.set(p.name, p.existingId); continue; }
    if (!plan.rows.some((r) => keep.has(r.key) && r.project === p.name && wouldWrite(r))) continue;
    const created = await store.createProject({ name: p.name, area_id: areaId(p.area) });
    projectIds.set(p.name, created.id);
    result.projects++;
  }
  const areaFor = (r: PlanRow) => areaId(plan.projects.find((p) => p.name === r.project)?.area ?? "work");
  const source = (r: PlanRow) => ({
    source_type: "claude_sync" as const, source_ref: `sync:${imp.id}`,
    source_text: `${r.project ? `${r.project}: ` : ""}${r.text}`.slice(0, 1000), capture_id: null, confidence: 0.9,
  });

  for (const r of plan.rows) {
    if (!keep.has(r.key) || !wouldWrite(r)) continue;
    const projectId = r.project ? projectIds.get(r.project) ?? null : null;

    if (r.kind === "fact" || r.kind === "status") {
      await store.createMemory({
        content: r.kind === "status" ? `${r.project ?? "Project"} — status, ${new Date(`${today}T12:00:00Z`).toLocaleDateString("en-IE", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}: ${r.text}` : r.title,
        area_id: areaFor(r), project_id: projectId, relevant_on: null, ...source(r),
      });
      result.memories++;
      continue;
    }

    if (r.action === "complete" && r.match) {
      await updateItemWithEffects(store, r.match.id, { status: "completed" });
      result.completed++;
      continue;
    }

    if (r.action === "update" && r.match) {
      const current = await store.getItem(r.match.id);
      if (current) {
        const patch: ItemPatch = {
          notes: [current.notes, `Updated by ${stamp}: “${r.text}”`].filter(Boolean).join("\n").slice(0, 5000),
        };
        for (const c of r.changes) {
          if (c.field === "project") patch.project_id = projectId;
          else if (c.field === "amount") { patch.amount = r.fields.amount; patch.currency = r.fields.currency; }
          else (patch as Record<string, unknown>)[c.field] = (r.fields as unknown as Record<string, unknown>)[c.field];
        }
        if (patch.due_date && current.status === "inbox") patch.status = "planned";
        await store.updateItem(current.id, patch);
        result.updated++;
        continue;
      }
      // The matched item was deleted since: create instead, so nothing Nicole kept is lost.
    }

    const f = r.fields;
    await store.createItem({
      kind: r.kind as ItemKind, title: r.title, notes: f.notes, area_id: areaFor(r), project_id: projectId,
      due_date: f.due_date, due_time: f.due_time, priority: "medium",
      status: r.kind === "waiting" ? "waiting" : f.due_date ? "planned" : "inbox",
      waiting_on: f.waiting_on, requested_on: r.kind === "waiting" ? today : null,
      follow_up_on: f.follow_up_on,
      promised_to: f.promised_to, recurrence: f.recurrence, amount: f.amount, currency: f.amount != null ? f.currency : null,
      ...source(r),
    });
    result.created++;
  }

  await store.updateImport(imp.id, { status: "applied", applied_at: new Date().toISOString(), result, project_id: [...projectIds.values()][0] ?? null });
  return result;
}

/** Rows that change something when kept. "Unchanged" rows never write. */
function wouldWrite(r: PlanRow): boolean {
  if (r.action === "unchanged") return false;
  // A skipped row writes only when it matched something completed: ticking it adds it again.
  if (r.action === "skip") return r.match !== null;
  return true;
}
