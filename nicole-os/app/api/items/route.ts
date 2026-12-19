import { NextResponse } from "next/server";
import { jsonBody, route } from "@/lib/api";
import { ItemCreateSchema } from "@/lib/itemInput";
import { getStore } from "@/lib/store";

// Direct creation without AI (used by "Add" inside an area or project).
export const POST = route(async (req: Request) => {
  const input = ItemCreateSchema.parse(await jsonBody(req));
  const store = await getStore();
  const item = await store.createItem({
    status: input.due_date ? "planned" : "inbox",
    ...input,
    source_type: "manual",
    confidence: 1,
  });
  return NextResponse.json({ item }, { status: 201 });
});
