import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonBody, route } from "@/lib/api";
import { answer } from "@/lib/ai/assistant";
import { loadSnapshot } from "@/lib/snapshot";
import { getStore, getToday } from "@/lib/store";

const Body = z.object({
  question: z.string().trim().min(1).max(2000),
  history: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().max(8000) })).max(20).default([]),
});

export const POST = route(async (req: Request) => {
  const { question, history } = Body.parse(await jsonBody(req));
  const store = await getStore();
  const { today, tz } = await getToday();
  return NextResponse.json(await answer(question, history, await loadSnapshot(store, today, tz)));
});
