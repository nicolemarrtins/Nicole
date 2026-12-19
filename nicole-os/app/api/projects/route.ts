import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonBody, route } from "@/lib/api";
import { isValidISODate } from "@/lib/dates";
import { getStore } from "@/lib/store";

const Body = z.object({
  name: z.string().trim().min(1).max(200),
  description: z.string().trim().max(2000).nullable().optional(),
  area_id: z.string().max(64).nullable().optional(),
  target_date: z.string().refine(isValidISODate).nullable().optional(),
});

export const POST = route(async (req: Request) => {
  const input = Body.parse(await jsonBody(req));
  const store = await getStore();
  const dup = (await store.listProjects()).find((p) => p.name.toLowerCase() === input.name.toLowerCase());
  if (dup) return NextResponse.json({ project: dup, existing: true });
  return NextResponse.json({ project: await store.createProject(input) }, { status: 201 });
});
