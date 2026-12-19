import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { getStore } from "@/lib/store";

export const DELETE = route(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  await (await getStore()).deleteMemory(id);
  return NextResponse.json({ ok: true });
});
