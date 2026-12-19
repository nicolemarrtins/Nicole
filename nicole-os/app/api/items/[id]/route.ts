import { NextResponse } from "next/server";
import { jsonBody, route } from "@/lib/api";
import { ItemPatchSchema } from "@/lib/itemInput";
import { getStore, NotFoundError } from "@/lib/store";
import type { ItemPatch } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const patch: ItemPatch = ItemPatchSchema.parse(await jsonBody(req));
  const store = await getStore();
  const existing = await store.getItem(id);
  if (!existing) throw new NotFoundError("Item");
  if (patch.status) {
    if (patch.status === "completed" && existing.status !== "completed") patch.completed_at = new Date().toISOString();
    if (patch.status !== "completed") patch.completed_at = null;
  }
  return NextResponse.json({ item: await store.updateItem(id, patch) });
});

export const DELETE = route(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  await (await getStore()).deleteItem(id);
  return NextResponse.json({ ok: true });
});
