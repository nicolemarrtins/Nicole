import { NextResponse } from "next/server";
import { route } from "@/lib/api";
import { getStore } from "@/lib/store";

export const POST = route(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const store = await getStore();
  // Discarded captures are kept (status only), so a mis-tap is recoverable.
  const capture = await store.updateCapture(id, { status: "discarded", processed_at: new Date().toISOString() });
  if (capture.source_type === "gmail") await store.updateEmailByCapture(id, { decision: "ignored" });
  return NextResponse.json({ capture });
});
