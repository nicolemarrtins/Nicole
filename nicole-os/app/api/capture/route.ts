import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonBody, route } from "@/lib/api";
import { proposeForCapture } from "@/lib/capture";
import { getStore, getToday } from "@/lib/store";

const Body = z.object({
  text: z.string().trim().min(1).max(10_000),
  source: z.enum(["manual", "voice"]).default("manual"),
  client_id: z.string().max(100).optional(), // idempotency key from the offline queue
});

export const POST = route(async (req: Request) => {
  const body = Body.parse(await jsonBody(req));
  const store = await getStore();

  // Offline queue may resend: if this client_id was already captured, return it instead of duplicating.
  if (body.client_id) {
    const recent = await store.listCaptures({ limit: 50 });
    const dup = recent.find((c) => c.source_ref === `client:${body.client_id}`);
    if (dup) return NextResponse.json({ capture: dup, proposal: dup.extraction ?? null, replay: true });
  }

  // 1. Save the raw words first. From here on, nothing can be lost.
  const capture = await store.createCapture({
    raw_text: body.text,
    source_type: body.source,
    source_ref: body.client_id ? `client:${body.client_id}` : null,
  });
  // 2. Understand + structure.
  const result = await proposeForCapture(store, capture, await getToday());
  return NextResponse.json(result, { status: 201 });
});
