import { findDuplicate, similarity } from "@/lib/dedupe";
import { isOpen, type AreaSlug, type Item, type ItemKind, type Memory, type Project, type Recurrence } from "@/lib/types";
import type { SectionKind } from "./format";
import type { ParsedSync, SyncEntry, Unparsed } from "./parse";

/**
 * Turn a parsed sync into a reviewable plan, comparing every line with what Nicole OS
 * already holds. Pure: the same inputs always give the same plan, so it is re-run at apply
 * time against the latest data (pasting the same sync twice changes nothing).
 */

export type PlanAction = "create" | "update" | "complete" | "unchanged" | "skip";
export type PlanKind = ItemKind | "fact" | "status";

export interface PlanFields {
  due_date: string | null;
  due_time: string | null;
  follow_up_on: string | null;
  waiting_on: string | null;
  promised_to: string | null;
  recurrence: Recurrence | null;
  amount: number | null;
  currency: string | null;
  notes: string | null;
}

export interface PlanRow {
  key: string;
  section: SectionKind | "stale";
  kind: PlanKind;
  action: PlanAction;
  /** Ticked by default in the preview ("Add all" applies every ticked row). */
  include: boolean;
  title: string;
  project: string | null;
  fields: PlanFields;
  match: { id: string; title: string; kind: string; status: string; due_date: string | null; score: number } | null;
  changes: { field: string; from: string | null; to: string | null }[];
  reason: string;
  text: string;
  line: number;
}

export interface PlanProject {
  name: string;
  existingId: string | null;
  area: AreaSlug;
  status: string | null;
}

export interface SyncPlan {
  projects: PlanProject[];
  rows: PlanRow[];
  unparsed: Unparsed[];
}

const KIND: Record<SectionKind, PlanKind> = {
  task: "task", done: "task", deadline: "deadline", milestone: "milestone", waiting: "waiting",
  commitment: "commitment", risk: "risk", decision: "decision", dependency: "risk", recurring: "task",
  context: "fact", status: "status",
};

function fieldsFor(e: SyncEntry): PlanFields {
  const waiting = e.section === "waiting";
  const notes = [
    e.section === "dependency" ? "Dependency" : null,
    e.when ? `When: ${e.when} (not an exact date)` : null,
  ].filter(Boolean).join(" · ");
  return {
    due_date: waiting ? null : e.due_date,
    due_time: waiting ? null : e.due_time,
    follow_up_on: waiting ? e.due_date : null,
    waiting_on: e.waiting_on,
    promised_to: e.promised_to,
    recurrence: e.recurrence,
    amount: e.amount,
    currency: e.currency,
    notes: notes || null,
  };
}

/** Can a sync line of this kind be the same record as an existing item of that kind? */
const GROUP: Partial<Record<PlanKind, string>> = { risk: "risk", decision: "decision", milestone: "milestone", deadline: "milestone" };
export function compatible(a: PlanKind, b: string): boolean {
  if (GROUP[a] === "milestone" || GROUP[b as PlanKind] === "milestone") {
    // A deadline may match a task with the same due date ("Submit nominations"), but a milestone never matches a task.
    if (a === "milestone" || b === "milestone") return GROUP[a] === "milestone" && GROUP[b as PlanKind] === "milestone";
  }
  const ga = GROUP[a] === "risk" || GROUP[a] === "decision" ? GROUP[a] : "action";
  const gb = GROUP[b as PlanKind] === "risk" || GROUP[b as PlanKind] === "decision" ? GROUP[b as PlanKind] : "action";
  return ga === gb;
}

export function planSync(
  parsed: ParsedSync,
  data: { items: Item[]; memories: Memory[]; projects: Project[]; areaSlugById: Record<string, AreaSlug> },
): SyncPlan {
  const projects: PlanProject[] = [];
  const rows: PlanRow[] = [];
  const seenTitles = new Map<string, string>(); // "project|title" → first row key

  const findProject = (name: string | null) => {
    if (!name) return null;
    const exact = data.projects.find((p) => p.name.trim().toLowerCase() === name.trim().toLowerCase());
    if (exact) return exact;
    let best: Project | null = null, bestScore = 0;
    for (const p of data.projects) {
      const s = similarity({ title: name }, { title: p.name });
      if (s >= 0.75 && s > bestScore) { best = p; bestScore = s; }
    }
    return best;
  };

  for (const block of parsed.blocks) {
    const existing = findProject(block.project);
    const area: AreaSlug = block.area ?? (existing?.area_id ? data.areaSlugById[existing.area_id] : undefined) ?? "work";
    const projectName = existing?.name ?? block.project;
    if (projectName && !projects.some((p) => p.name === projectName)) {
      projects.push({ name: projectName, existingId: existing?.id ?? null, area, status: block.status });
    }
    const inProject = existing ? data.items.filter((i) => i.project_id === existing.id) : [];
    const matchedIds = new Set<string>();

    for (const e of block.entries) {
      const kind = KIND[e.section];
      const fields = fieldsFor(e);
      const base = { key: e.key, section: e.section, kind, title: e.title, project: projectName, fields, text: e.text, line: e.line, changes: [] as PlanRow["changes"] };

      const dupKey = `${projectName ?? ""}|${e.title.toLowerCase()}`;
      if (seenTitles.has(dupKey)) {
        rows.push({ ...base, action: "skip", include: false, match: null, reason: "Repeated in this sync" });
        continue;
      }
      seenTitles.set(dupKey, e.key);

      if (kind === "fact") {
        const known = data.memories.find((m) => similarity({ title: e.title }, { title: m.content }) >= 0.62);
        rows.push(known
          ? { ...base, action: "unchanged", include: false, match: { id: known.id, title: known.content, kind: "fact", status: "memory", due_date: null, score: 1 }, reason: "Already remembered" }
          : { ...base, action: "create", include: true, match: null, reason: "New fact to remember" });
        continue;
      }

      // Same project first, by title alone (so a moved date reads as an update); then anywhere
      // open, by title + date (the "Gmail found the same bill" case).
      const same = (i: Item) => compatible(kind, i.kind);
      const local = inProject.filter(same);
      const titleOnly = findDuplicate({ title: e.title }, local.filter(isOpen)) ?? findDuplicate({ title: e.title }, local.filter((i) => !isOpen(i)));
      const anywhere = titleOnly ? null : findDuplicate({ title: e.title, due_date: fields.due_date, kind }, data.items.filter((i) => isOpen(i) && same(i)));
      const hit = titleOnly ?? anywhere;
      const item = hit ? data.items.find((i) => i.id === hit.id) ?? null : null;
      const match = item && hit ? { id: item.id, title: item.title, kind: item.kind, status: item.status, due_date: item.due_date, score: Math.round(hit.score * 100) / 100 } : null;
      if (item) matchedIds.add(item.id);

      if (e.done) {
        if (item && isOpen(item)) rows.push({ ...base, action: "complete", include: true, match, reason: "The sync says this is done" });
        else if (item) rows.push({ ...base, action: "unchanged", include: false, match, reason: "Already done in Nicole OS" });
        else rows.push({ ...base, action: "skip", include: false, match: null, reason: "Done, and never tracked here — nothing to add" });
        continue;
      }
      if (item && !isOpen(item)) {
        rows.push({ ...base, action: "skip", include: false, match, reason: `You ${item.status === "cancelled" ? "dropped" : "completed"} “${item.title}” — tick to add it again` });
        continue;
      }
      if (item) {
        const changes: PlanRow["changes"] = [];
        const diff = (field: string, from: string | number | null, to: string | number | null) => {
          if (to !== null && to !== undefined && String(to) !== String(from ?? "")) changes.push({ field, from: from === null ? null : String(from), to: String(to) });
        };
        diff("due_date", item.due_date, fields.due_date);
        diff("follow_up_on", item.follow_up_on, fields.follow_up_on);
        if (!item.waiting_on) diff("waiting_on", null, fields.waiting_on);
        if (!item.promised_to) diff("promised_to", null, fields.promised_to);
        if (!item.recurrence) diff("recurrence", null, fields.recurrence);
        if (item.amount == null) diff("amount", null, fields.amount);
        // Also file it into the sync's project — even one this sync is about to create.
        if (!item.project_id && projectName) diff("project", null, projectName);
        rows.push(changes.length
          ? { ...base, changes, action: "update", include: true, match, reason: `Updates “${item.title}”` }
          : { ...base, action: "unchanged", include: false, match, reason: `Already in Nicole OS as “${item.title}”` });
        continue;
      }
      rows.push({ ...base, action: "create", include: true, match: null, reason: "New" });
    }

    if (block.status && projectName) {
      const statusText = `Status: ${block.status}`;
      const known = data.memories.some((m) => m.project_id === existing?.id && m.content.endsWith(block.status!));
      rows.push({
        key: `${block.project}:status`, section: "status", kind: "status", title: statusText, project: projectName,
        fields: fieldsFor({ section: "status" } as SyncEntry), match: null, changes: [], text: block.status, line: 0,
        action: known ? "unchanged" : "create", include: !known, reason: known ? "Same status as last time" : "Project status, kept as a note",
      });
    }

    // Project sync: open items that earlier syncs brought in, not mentioned this time.
    for (const i of inProject) {
      if (!isOpen(i) || matchedIds.has(i.id) || i.source_type !== "claude_sync") continue;
      rows.push({
        key: `stale:${i.id}`, section: "stale", kind: i.kind, title: i.title, project: projectName,
        fields: fieldsFor({ section: "task" } as SyncEntry), match: { id: i.id, title: i.title, kind: i.kind, status: i.status, due_date: i.due_date, score: 1 },
        changes: [], text: i.title, line: 0, action: "complete", include: false,
        reason: "From an earlier sync and not mentioned this time — finished? (left open unless you tick it)",
      });
    }
  }
  return { projects, rows, unparsed: parsed.unparsed };
}

/** "3 tasks · 2 deadlines · 1 milestone …" for the preview header (spec §14). */
export function planCounts(plan: SyncPlan): { label: string; n: number }[] {
  const LABEL: Record<string, [string, string]> = {
    task: ["task", "tasks"], deadline: ["deadline", "deadlines"], milestone: ["milestone", "milestones"],
    waiting: ["waiting-for item", "waiting-for items"], commitment: ["commitment", "commitments"], risk: ["risk", "risks"],
    decision: ["decision", "decisions"], fact: ["fact to remember", "facts to remember"], status: ["status note", "status notes"],
  };
  const out: { label: string; n: number }[] = [];
  const by = new Map<string, number>();
  for (const r of plan.rows) if (r.action === "create") by.set(r.kind, (by.get(r.kind) ?? 0) + 1);
  for (const [k, [one, many]] of Object.entries(LABEL)) {
    const n = by.get(k) ?? 0;
    if (n) out.push({ label: n === 1 ? one : many, n });
  }
  const upd = plan.rows.filter((r) => r.action === "update").length;
  const done = plan.rows.filter((r) => r.action === "complete" && r.section !== "stale").length;
  const same = plan.rows.filter((r) => r.action === "unchanged").length;
  if (upd) out.push({ label: upd === 1 ? "update" : "updates", n: upd });
  if (done) out.push({ label: "marked done", n: done });
  if (same) out.push({ label: "already in Nicole OS", n: same });
  return out;
}
