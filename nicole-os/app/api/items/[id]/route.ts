import { NextResponse } from "next/server";
import { jsonBody, route } from "@/lib/api";
import { ItemPatchSchema } from "@/lib/itemInput";
import { updateItemWithEffects } from "@/lib/itemActions";
import { getStore } from "@/lib/store";
import type { ItemPatch } from "@/lib/types";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = route(async (req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  const patch: ItemPatch = ItemPatchSchema.parse(await jsonBody(req));
  return NextResponse.json(await updateItemWithEffects(await getStore(), id, patch));
});

export const DELETE = route(async (_req: Request, ctx: Ctx) => {
  const { id } = await ctx.params;
  await (await getStore()).deleteItem(id);
  return NextResponse.json({ ok: true });
});
