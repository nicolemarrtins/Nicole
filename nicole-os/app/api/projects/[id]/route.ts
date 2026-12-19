import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonBody, route } from "@/lib/api";
import { isValidISODate } from "@/lib/dates";
import { getStore } from "@/lib/store";

const Patch = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).nullable(),
  area_id: z.string().max(64).nullable(),
  status: z.enum(["active", "paused", "done", "archived"]),
  target_date: z.string().refine(isValidISODate).nullable(),
}).partial().strict();

export const PATCH = route(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const patch = Patch.parse(await jsonBody(req));
  return NextResponse.json({ project: await (await getStore()).updateProject(id, patch) });
});
