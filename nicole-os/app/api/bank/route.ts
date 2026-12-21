import { NextResponse } from "next/server";
import { z } from "zod";
import { BadRequest, jsonBody, route } from "@/lib/api";
import { detectRecurring } from "@/lib/bank";
import { addDays } from "@/lib/dates";
import { updateItemWithEffects } from "@/lib/itemActions";
import { getStore, getToday, NotFoundError } from "@/lib/store";

const Body = z.discriminatedUnion("action", [
  // "Yes, that paid it": completes the item (spawning the next repeat) and links the transaction.
  z.object({ action: z.literal("paid"), item_id: z.string(), tx_id: z.string() }),
  z.object({ action: z.literal("not_paid"), tx_id: z.string() }),
  // A detected repeating charge: start tracking it as a repeating payment, or stop suggesting it.
  z.object({ action: z.literal("track"), key: z.string() }),
  z.object({ action: z.literal("ignore_recurring"), key: z.string() }),
]);

/** Nicole's answers to bank suggestions. Nothing here happens without her tap. */
export const POST = route(async (req: Request) => {
  const body = Body.parse(await jsonBody(req));
  const store = await getStore();
  const { today } = await getToday();

  if (body.action === "paid") {
    const r = await updateItemWithEffects(store, body.item_id, { status: "completed" });
    await store.updateTransaction(body.tx_id, { match_state: "confirmed", matched_item_id: body.item_id });
    return NextResponse.json(r);
  }
  if (body.action === "not_paid") {
    await store.updateTransaction(body.tx_id, { match_state: "dismissed" });
    return NextResponse.json({ ok: true });
  }

  const txs = await store.listTransactions({ since: addDays(today, -400) });
  const s = detectRecurring(txs, await store.listItems({}), today).find((r) => r.key === body.key);
  if (!s) throw new NotFoundError("Suggestion");
  if (body.action === "ignore_recurring") {
    for (const id of s.txIds) await store.updateTransaction(id, { recurring_dismissed: true });
    return NextResponse.json({ ok: true });
  }
  const money = (await store.listAreas()).find((a) => a.slug === "money");
  if (!money) throw new BadRequest("Money area missing");
  const item = await store.createItem({
    kind: "payment", title: s.name, area_id: money.id, due_date: s.next, amount: s.amount, currency: s.currency,
    recurrence: s.recurrence, status: "planned", source_type: "bank", source_ref: `bank:${s.key}`,
    source_text: `${s.count} payments to ${s.merchant}, last on ${s.last}`, confidence: 0.7,
  });
  return NextResponse.json({ item });
});
