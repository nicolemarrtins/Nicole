import { NextResponse } from "next/server";
import { z } from "zod";
import { BadRequest, jsonBody, route } from "@/lib/api";
import { getStore, getToday } from "@/lib/store";
import { disconnect, loadSample, syncProvider } from "@/lib/integrations/sync";
import { PROVIDERS } from "@/lib/integrations/types";

const Body = z.object({ action: z.enum(["sync", "sample", "disconnect"]) });

/** POST /api/integrations/:provider { action } — sync now, load sample data, or disconnect. */
export const POST = route(async (req: Request, ctx: { params: Promise<{ provider: string }> }) => {
  const { provider } = await ctx.params;
  const p = PROVIDERS.find((x) => x === provider);
  if (!p) throw new BadRequest("Unknown provider");
  const { action } = Body.parse(await jsonBody(req));
  const store = await getStore();
  if (action === "disconnect") {
    await disconnect(store, p);
    return NextResponse.json({ ok: true, message: "Disconnected. Synced data was removed; items you accepted stay." });
  }
  const when = await getToday();
  const r = action === "sample" ? await loadSample(store, p, when) : await syncProvider(store, p, when);
  return NextResponse.json(r, { status: r.ok ? 200 : 422 });
});
