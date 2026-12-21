import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { addDays } from "../lib/dates";
import { detectRecurring, matchPayments, prettyMerchant } from "../lib/bank";
import { eventDays, eventsOn, fromGoogleEvent } from "../lib/events";
import { looksActionable, rulesText } from "../lib/integrations/email";
import { sampleEmails, sampleTransactions, zonedToUtc } from "../lib/integrations/mock";
import { composeReminders } from "../lib/reminders";
import type { Snapshot } from "../lib/intelligence";
import type { CalendarEvent, Transaction } from "../lib/integrations/types";
import type { Item } from "../lib/types";

const TODAY = "2026-12-21";
let n = 0;
const item = (p: Partial<Item>): Item => ({
  id: `i${++n}`, kind: "task", title: "Thing", notes: null, area_id: null, project_id: null, due_date: null,
  due_time: null, priority: "medium", status: "planned", recurrence: null, amount: null, currency: null,
  waiting_on: null, requested_on: null, follow_up_on: null, promised_to: null, source_type: "manual",
  source_ref: null, source_text: null, capture_id: null, confidence: 1, created_at: `${TODAY}T08:00:00Z`,
  updated_at: `${TODAY}T08:00:00Z`, completed_at: null, ...p,
});
const txs = (list = sampleTransactions(TODAY)): Transaction[] =>
  list.map((t, i) => ({ ...t, id: `t${i}`, matched_item_id: null, match_state: null, recurring_dismissed: false, created_at: "" }));

// ───────────────────────── email ─────────────────────────

test("email: only plausibly actionable mail goes further", () => {
  const byId = Object.fromEntries(sampleEmails(TODAY).map((m) => [m.id, m]));
  assert.ok(looksActionable(byId["mock-bill"]));
  assert.ok(looksActionable(byId["mock-appointment"]));
  assert.ok(looksActionable(byId["mock-renewal"]));
  assert.ok(looksActionable(byId["mock-friend"]));
  assert.ok(!looksActionable(byId["mock-newsletter"]));
  assert.ok(!looksActionable(byId["mock-shipped"]));
  assert.ok(!looksActionable(byId["mock-security"]));
  assert.match(rulesText(byId["mock-bill"]), /due on/);
});

test("email pipeline: proposals for review, nothing created, idempotent, removable", async () => {
  process.env.NICOLE_DATA_DIR = mkdtempSync(path.join(tmpdir(), "nos-test-"));
  delete process.env.ANTHROPIC_API_KEY;
  const { LocalStore } = await import("../lib/store/local");
  const { processEmails } = await import("../lib/integrations/email");
  const store = new LocalStore();
  const when = { today: TODAY, tz: "Europe/Lisbon" };

  const r = await processEmails(store, sampleEmails(TODAY), when, { mock: true });
  assert.equal(r.looked, 7);
  assert.equal(r.skipped, 3);
  assert.equal(r.proposed, 4);
  assert.equal((await store.listItems({})).length, 0, "emails never create items by themselves");

  const caps = await store.listCaptures({ status: ["proposed"] });
  assert.equal(caps.length, 4);
  assert.ok(caps.every((c) => c.source_type === "gmail" && c.source_ref?.startsWith("gmail:mock-")));
  const bill = caps.find((c) => c.source_ref === "gmail:mock-bill")!;
  const proposal = bill.extraction as { items: { type: string; amount: number | null; due_date: string | null }[] };
  assert.equal(proposal.items[0].type, "payment");
  assert.equal(proposal.items[0].amount, 84.2);
  assert.equal(proposal.items[0].due_date, addDays(TODAY, 9));

  // Skipped mail keeps metadata only.
  const skipped = await store.listEmails({ decision: ["skipped"] });
  assert.equal(skipped.length, 3);
  assert.ok(skipped.every((e) => e.capture_id === null));

  const again = await processEmails(store, sampleEmails(TODAY), when, { mock: true });
  assert.equal(again.looked, 0, "already-seen emails are not processed twice");

  await store.deleteSyncedData("gmail", true);
  assert.equal((await store.listCaptures({ status: ["proposed"] })).length, 0);
  assert.equal((await store.listEmails()).length, 0);
});

// ───────────────────────── calendar ─────────────────────────

test("calendar: Google events map correctly; cancelled ones are dropped", () => {
  const timed = fromGoogleEvent({ id: "a", summary: "Dentist", start: { dateTime: "2026-12-22T10:30:00Z" }, end: { dateTime: "2026-12-22T11:00:00Z" } })!;
  assert.equal(timed.all_day, false);
  assert.equal(timed.starts_at, "2026-12-22T10:30:00.000Z");
  const allDay = fromGoogleEvent({ id: "b", summary: "Trip", start: { date: "2026-12-24" }, end: { date: "2026-12-27" } })!;
  assert.deepEqual(eventDays({ ...allDay }, "Asia/Tokyo"), { first: "2026-12-24", last: "2026-12-26" });
  assert.equal(fromGoogleEvent({ id: "c", status: "cancelled", start: { date: "2026-12-24" } }), null);
  assert.equal(fromGoogleEvent({ id: "d", start: { date: "2026-12-24" } })!.title, "(No title)");
});

test("calendar: 'today' follows Nicole's timezone", () => {
  const ev = { id: "e", title: "Late call", starts_at: "2026-12-21T23:30:00.000Z", ends_at: "2026-12-22T00:00:00.000Z", all_day: false } as CalendarEvent;
  assert.equal(eventsOn([ev], "2026-12-21", "Europe/Lisbon").length, 1);
  assert.equal(eventsOn([ev], "2026-12-22", "Asia/Tokyo").length, 1);
  assert.equal(eventsOn([ev], "2026-12-21", "Asia/Tokyo").length, 0);
});

test("zonedToUtc handles offsets and daylight saving", () => {
  assert.equal(zonedToUtc("2026-12-21", "18:00", "Europe/Lisbon"), "2026-12-21T18:00:00.000Z");
  assert.equal(zonedToUtc("2026-07-01", "18:00", "Europe/Lisbon"), "2026-07-01T17:00:00.000Z");
  assert.equal(zonedToUtc("2026-12-21", "18:00", "America/New_York"), "2026-12-21T23:00:00.000Z");
});

// ───────────────────────── bank ─────────────────────────

test("bank: a matching debit suggests 'looks paid' — once, and not after dismissal", () => {
  const netflix = item({ title: "Netflix subscription", kind: "payment", amount: 15.99, currency: "EUR", due_date: addDays(TODAY, -3) });
  const other = item({ title: "Car tax", kind: "payment", amount: 120, currency: "EUR", due_date: TODAY });
  const t = txs();
  const s = matchPayments([netflix, other], t, TODAY);
  assert.equal(s.length, 1);
  assert.equal(s[0].item.id, netflix.id);
  assert.match(s[0].reason, /NETFLIX/);
  const dismissed = t.map((x) => (x.id === s[0].tx.id ? { ...x, match_state: "dismissed" as const } : x));
  assert.equal(matchPayments([netflix], dismissed, TODAY).length, 0);
  assert.equal(matchPayments([{ ...netflix, status: "completed" }], t, TODAY).length, 0, "completed items aren't matched");
});

test("bank: repeating charges are detected unless already tracked or dismissed", () => {
  const found = detectRecurring(txs(), [], TODAY);
  const names = found.map((f) => f.merchant);
  for (const m of ["NETFLIX.COM", "Spotify P0F3A", "FLYEFIT DUBLIN", "J MURPHY RENT STO", "THREE IRELAND DD"]) assert.ok(names.includes(m), m);
  assert.ok(!names.includes("TESCO STORES"), "varying amounts are not a subscription");
  assert.ok(!names.some((x) => /SALARY/.test(x)), "income is ignored");
  assert.equal(found.find((f) => f.merchant === "NETFLIX.COM")!.recurrence, "monthly");
  assert.deepEqual(["NETFLIX.COM", "Spotify P0F3A", "J MURPHY RENT STO", "THREE IRELAND DD"].map(prettyMerchant), ["Netflix", "Spotify", "J Murphy Rent", "Three Ireland"]);

  const tracked = detectRecurring(txs(), [item({ title: "Netflix", kind: "payment", recurrence: "monthly" })], TODAY);
  assert.ok(!tracked.some((f) => f.merchant === "NETFLIX.COM"));
  const loose = detectRecurring(txs(), [item({ title: "Pay Electric Ireland bill", kind: "payment", amount: 84.2 })], TODAY);
  assert.ok(loose.some((f) => f.merchant === "THREE IRELAND DD"), "one shared word with a different amount isn't 'tracked'");
  const t = txs().map((x) => (x.merchant === "Spotify P0F3A" ? { ...x, recurring_dismissed: true } : x));
  assert.ok(!detectRecurring(t, [], TODAY).some((f) => f.merchant === "Spotify P0F3A"));
});

// ───────────────────────── reminders ─────────────────────────

const snap = (items: Item[]): Snapshot => ({ today: TODAY, items, memories: [], captures: [], projects: [], areas: [], events: [], tz: "Europe/Lisbon" });

test("reminders: quiet hours, morning digest, urgent once, evening check-in", () => {
  const rent = item({ title: "Pay rent", kind: "payment", amount: 950, currency: "EUR", due_date: addDays(TODAY, -2), priority: "high" });
  const call = item({ title: "Call the bank", due_date: TODAY });
  const s = snap([rent, call]);

  assert.deepEqual(composeReminders(s, 23), []);
  assert.deepEqual(composeReminders(s, 6), []);

  const morning = composeReminders(s, 9);
  assert.equal(morning.length, 1);
  assert.equal(morning[0].dedupe_key, `briefing:${TODAY}`);
  assert.match(morning[0].body, /1 overdue: Pay rent \(€950\)/);
  assert.match(morning[0].body, /Today: Call the bank/);

  const afternoon = composeReminders(s, 14);
  assert.deepEqual(afternoon.map((r) => r.dedupe_key), [`item:${rent.id}:${TODAY}`], "only the item above the bar");

  const evening = composeReminders(s, 20);
  assert.ok(evening.some((r) => r.dedupe_key === `checkin:${TODAY}`));

  assert.deepEqual(composeReminders(snap([]), 9), [], "nothing to say → no digest");
});
