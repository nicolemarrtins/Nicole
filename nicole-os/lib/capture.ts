import "server-only";
import { isValidISODate, isValidTime } from "@/lib/dates";
import { extract } from "@/lib/ai/extract";
import type { ConfirmInput, Proposal } from "@/lib/ai/schema";
import type { Store } from "@/lib/store";
import type { Capture, Item, ItemPatch, ItemStatus } from "@/lib/types";

/** Run AI extraction for a capture and store the proposal on it. Never throws away the capture. */
export async function proposeForCapture(
  store: Store,
  capture: Capture,
  when: { today: string; tz: string },
): Promise<{ capture: Capture; proposal: Proposal | null }> {
  try {
    const [areas, projects, openItems, memories] = await Promise.all([
      store.listAreas(),
      store.listProjects(),
      store.listItems({ open: true, limit: 300 }),
      store.listMemories({ limit: 80 }),
    ]);
    const proposal = await extract(capture.raw_text, {
      today: when.today, timezone: when.tz, areas, projects: projects.filter((p) => p.status === "active"),
      openItems, memories,
    });
    const updated = await store.updateCapture(capture.id, {
      status: "proposed", engine: proposal.engine, extraction: proposal, error: null,
    });
    return { capture: updated, proposal };
  } catch (e) {
    console.error("Extraction failed for capture", capture.id, e);
    const updated = await store.updateCapture(capture.id, {
      status: "failed", error: e instanceof Error ? e.message.slice(0, 500) : "Unknown error",
    });
    return { capture: updated, proposal: null };
  }
}

function statusFor(type: string, due: string | null): ItemStatus {
  if (type === "waiting") return "waiting";
  return due ? "planned" : "inbox";
}

/** Apply Nicole's confirmed choices: create items/memories or merge into existing ones. */
export async function confirmCapture(store: Store, capture: Capture, input: ConfirmInput) {
  const areas = await store.listAreas();
  const areaId = (slug: string | null | undefined) => (slug ? areas.find((a) => a.slug === slug)?.id ?? null : null);
  const created: Item[] = [];
  const merged: Item[] = [];
  let memories = 0;
  const newProjects = new Map<string, string>();

  for (const it of input.items) {
    if (it.action === "skip") continue;
    const due = isValidISODate(it.due_date) ? it.due_date : null;
    const time = isValidTime(it.due_time) ? it.due_time : null;
    const follow = isValidISODate(it.follow_up_on) ? it.follow_up_on : null;

    let projectId = it.project_id ?? null;
    if (projectId && !(await store.getProject(projectId))) projectId = null;
    if (!projectId && it.new_project_name) {
      const key = it.new_project_name.toLowerCase();
      projectId = newProjects.get(key) ?? null;
      if (!projectId) {
        const existing = (await store.listProjects()).find((p) => p.name.toLowerCase() === key);
        projectId = existing?.id ?? (await store.createProject({ name: it.new_project_name, area_id: areaId(it.area) })).id;
        newProjects.set(key, projectId);
      }
    }

    if (it.type === "fact") {
      await store.createMemory({
        content: it.title, area_id: areaId(it.area), project_id: projectId, relevant_on: due,
        source_type: capture.source_type, source_text: capture.raw_text, capture_id: capture.id,
        confidence: it.confidence ?? null,
      });
      memories++;
      continue;
    }

    if (it.action === "merge" && it.merge_into) {
      const existing = await store.getItem(it.merge_into);
      if (existing) {
        const patch: ItemPatch = {
          notes: [existing.notes, `Also captured ${new Date().toISOString().slice(0, 10)}: “${capture.raw_text.slice(0, 300)}”`]
            .filter(Boolean).join("\n"),
        };
        // Fill gaps; a date Nicole confirmed in this capture updates the record.
        if (due) patch.due_date = due;
        if (time) patch.due_time = time;
        if (!existing.area_id && it.area) patch.area_id = areaId(it.area);
        if (!existing.project_id && projectId) patch.project_id = projectId;
        if (!existing.waiting_on && it.waiting_on) patch.waiting_on = it.waiting_on;
        if (!existing.promised_to && it.promised_to) patch.promised_to = it.promised_to;
        if (follow) patch.follow_up_on = follow;
        if (existing.amount == null && it.amount != null) {
          patch.amount = it.amount;
          patch.currency = it.currency ?? null;
        }
        if (!existing.recurrence && it.recurrence) patch.recurrence = it.recurrence;
        if (existing.status === "inbox" && due) patch.status = "planned";
        merged.push(await store.updateItem(existing.id, patch));
        continue;
      }
      // Duplicate vanished in the meantime: fall through and create, so nothing is lost.
    }

    created.push(
      await store.createItem({
        kind: it.type,
        title: it.title,
        notes: it.notes ?? null,
        area_id: areaId(it.area),
        project_id: projectId,
        due_date: due,
        due_time: time,
        priority: it.priority ?? "medium",
        status: statusFor(it.type, due ?? follow),
        waiting_on: it.waiting_on ?? null,
        requested_on: it.type === "waiting" ? capture.created_at.slice(0, 10) : null,
        follow_up_on: follow,
        promised_to: it.promised_to ?? null,
        amount: it.amount ?? null,
        currency: it.amount != null ? it.currency ?? null : null,
        recurrence: it.recurrence ?? null,
        source_type: capture.source_type,
        // Where it came from, so Nicole can always trace a record back (e.g. the Gmail message).
        source_ref: capture.source_type === "manual" || capture.source_type === "voice" ? null : capture.source_ref,
        source_text: capture.raw_text,
        capture_id: capture.id,
        confidence: it.confidence ?? null,
      }),
    );
  }

  await store.updateCapture(capture.id, { status: "processed", processed_at: new Date().toISOString() });
  if (capture.source_type === "gmail") {
    await store.updateEmailByCapture(capture.id, { decision: "accepted", item_id: created[0]?.id ?? merged[0]?.id ?? null });
  }
  return { created, merged, memories };
}
