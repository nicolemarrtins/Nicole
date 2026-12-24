import { NextResponse } from "next/server";
import { z } from "zod";
import { BadRequest, jsonBody, route } from "@/lib/api";
import { getStore, getToday } from "@/lib/store";
import { MAX_SYNC_CHARS, previewSync } from "@/lib/sync/apply";
import { planCounts } from "@/lib/sync/plan";

const Body = z.object({ text: z.string().trim().min(1).max(MAX_SYNC_CHARS) });

/** POST /api/sync { text } → keeps the paste verbatim and returns the import preview. Changes nothing else. */
export const POST = route(async (req: Request) => {
  const { text } = Body.parse(await jsonBody(req));
  const store = await getStore();
  const { today } = await getToday();
  const { imp, preview } = await previewSync(store, text, today);
  if (!preview.recognised && !preview.plan.rows.length) {
    await store.updateImport(imp.id, { status: "discarded" });
    throw new BadRequest("This doesn't look like a Nicole OS Sync. Use the Sync prompt in your Claude project, or add it through quick capture instead.");
  }
  return NextResponse.json({ id: imp.id, preview, counts: planCounts(preview.plan) });
});
