import { NextResponse } from "next/server";
import { jsonBody, route, BadRequest } from "@/lib/api";
import { ConfirmSchema } from "@/lib/ai/schema";
import { confirmCapture } from "@/lib/capture";
import { getStore, NotFoundError } from "@/lib/store";

export const POST = route(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const input = ConfirmSchema.parse(await jsonBody(req));
  const store = await getStore();
  const capture = await store.getCapture(id);
  if (!capture) throw new NotFoundError("Capture");
  if (capture.status === "processed") throw new BadRequest("This capture was already saved.");
  const result = await confirmCapture(store, capture, input);
  return NextResponse.json({
    created: result.created.length,
    merged: result.merged.length,
    memories: result.memories,
  });
});
