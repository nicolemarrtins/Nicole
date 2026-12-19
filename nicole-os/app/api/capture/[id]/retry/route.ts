import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { proposeForCapture } from "@/lib/capture";
import { getStore, getToday, NotFoundError } from "@/lib/store";

export const POST = route(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const store = await getStore();
  const capture = await store.getCapture(id);
  if (!capture) throw new NotFoundError("Capture");
  return NextResponse.json(await proposeForCapture(store, capture, await getToday()));
});
