import { NextResponse } from "next/server";
import { z } from "zod";
import { BadRequest, jsonBody, route } from "@/lib/api";
import { getStore, getToday, NotFoundError } from "@/lib/store";
import { applySync } from "@/lib/sync/apply";

const Body = z.discriminatedUnion("action", [
  z.object({ action: z.literal("apply"), include: z.array(z.string().max(200)).max(500) }),
  z.object({ action: z.literal("discard") }),
]);

/** Apply the rows Nicole kept, or discard the preview (the paste itself is kept). */
export const POST = route(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const body = Body.parse(await jsonBody(req));
  const store = await getStore();
  const imp = await store.getImport(id);
  if (!imp) throw new NotFoundError("Import");
  if (imp.status !== "preview") throw new BadRequest(`This sync was already ${imp.status}.`);
  if (body.action === "discard") {
    await store.updateImport(id, { status: "discarded" });
    return NextResponse.json({ ok: true });
  }
  const { today } = await getToday();
  return NextResponse.json({ result: await applySync(store, imp, body.include, today) });
});
