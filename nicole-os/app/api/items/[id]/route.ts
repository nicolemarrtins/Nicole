import { NextResponse } from "next/server";
import { jsonBody, route } from "@/lib/api";
import { ItemPatchSchema } from "@/lib/itemInput";
import { nextOccurrence } from "@/lib/recurrence";
import { getStore, NotFoundError, type Store } from "@/lib/store";
import { isOpen, type Item, type ItemPatch } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

/** When a recurring item is completed, create its next occurrence (once). */
async function spawnNext(store: Store, item: Item): Promise<Item | null> {
  if (!item.recurrence || !item.due_date) return null;
  const ref = `recurrence:${item.id}`;
  const existing = await store.listItems({ sourceRef: ref });
  if (existing.length) return null;
  const due = nextOccurrence(item.due_date, item.recurrence);
  return store.createItem({
    kind: item.kind, title: item.title, notes: item.notes, area_id: item.area_id, project_id: item.project_id,
    due_date: due, due_time: item.due_time, priority: item.priority, status: "planned", recurrence: item.recurrence,
    amount: item.amount, currency: item.currency, waiting_on: item.waiting_on, promised_to: item.promised_to,
    follow_up_on: item.follow_up_on ? nextOccurrence(item.follow_up_on, item.recurrence) : null,
    source_type: item.source_type, source_ref: ref, source_text: item.source_text, capture_id: item.capture_id,
    confidence: item.confidence,
  });
}

/** Undo of a completion: remove the occurrence it spawned, if still untouched and open. */
async function unspawn(store: Store, item: Item) {
  for (const n of await store.listItems({ sourceRef: `recurrence:${item.id}` })) {
    if (isOpen(n) && n.updated_at === n.created_at) await store.deleteItem(n.id);
  }
}

export const PATCH = route(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const patch: ItemPatch = ItemPatchSchema.parse(await jsonBody(req));
  const store = await getStore();
  const existing = await store.getItem(id);
  if (!existing) throw new NotFoundError("Item");
  if (patch.amount === null) patch.currency = null;

  const completing = patch.status === "completed" && existing.status !== "completed";
  const reopening = patch.status !== undefined && patch.status !== "completed" && existing.status === "completed";
  if (completing) patch.completed_at = new Date().toISOString();
  if (reopening) patch.completed_at = null;

  const item = await store.updateItem(id, patch);
  const next = completing ? await spawnNext(store, item) : null;
  if (reopening) await unspawn(store, item);
  return NextResponse.json({ item, next });
});

export const DELETE = route(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  await (await getStore()).deleteItem(id);
  return NextResponse.json({ ok: true });
});
