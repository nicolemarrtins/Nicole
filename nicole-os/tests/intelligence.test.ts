import { test } from "node:test";
import assert from "node:assert/strict";
import { dailyBriefing, importance, moneyRadar, weeklyReset, whatAmIForgetting, type Snapshot } from "../lib/intelligence";
import type { Area, Item, Memory } from "../lib/types";

const TODAY = "2026-12-20";
let n = 0;
const item = (p: Partial<Item>): Item => ({
  id: `i${++n}`, kind: "task", title: "Thing", notes: null, area_id: null, project_id: null, due_date: null,
  due_time: null, priority: "medium", status: "planned", recurrence: null, amount: null, currency: null,
  waiting_on: null, requested_on: null, follow_up_on: null, promised_to: null, source_type: "manual",
  source_ref: null, source_text: null, capture_id: null, confidence: 1, created_at: `${TODAY}T08:00:00Z`,
  updated_at: `${TODAY}T08:00:00Z`, completed_at: null, ...p,
});
const areas: Area[] = [{ id: "a-work", slug: "work", name: "Work", emoji: "", sort_order: 1 }, { id: "a-personal", slug: "personal", name: "Personal", emoji: "", sort_order: 2 }];
const snap = (items: Item[], memories: Memory[] = []): Snapshot => ({ today: TODAY, items, memories, captures: [], projects: [], areas });

test("importance ranks overdue money above a someday task", () => {
  const a = importance(item({ kind: "payment", due_date: "2026-12-18", amount: 800 }), TODAY);
  const b = importance(item({ priority: "low" }), TODAY);
  assert.ok(a >= 0.8 && b < 0.2, `${a} ${b}`);
});

test("forgetting: confirmed before possible before inferred, and labelled", () => {
  const items = [
    item({ title: "Pay electricity", kind: "payment", due_date: "2026-12-21", amount: 60, currency: "EUR" }),
    item({ title: "Send photos", kind: "commitment", promised_to: "Sarah", created_at: "2026-12-10T08:00:00Z" }),
    item({ title: "Italy — test cases", kind: "waiting", status: "waiting", waiting_on: "Italy", requested_on: "2026-12-01", follow_up_on: "2026-12-19" }),
    item({ title: "Old idea", created_at: "2026-11-01T08:00:00Z" }),
  ];
  const mem: Memory = { id: "m1", content: "Passport expires in March", area_id: null, project_id: null, related_item_id: null, relevant_on: "2027-03-01", source_type: "manual", source_text: null, capture_id: null, confidence: 1, created_at: "" };
  const f = whatAmIForgetting(snap(items, [mem]));
  const certs = f.map((x) => x.certainty);
  assert.deepEqual([...certs].sort((a, b) => ["confirmed", "possible", "inferred"].indexOf(a) - ["confirmed", "possible", "inferred"].indexOf(b)), certs);
  assert.ok(f.some((x) => x.certainty === "confirmed" && x.title.startsWith("Pay electricity (€60)")));
  assert.ok(f.some((x) => x.certainty === "confirmed" && x.title.startsWith("Follow up: Italy")));
  assert.ok(f.some((x) => x.certainty === "possible" && x.reason.includes("promised this to Sarah")));
  assert.ok(f.some((x) => x.certainty === "possible" && x.title === "Old idea"));
  assert.ok(f.some((x) => x.certainty === "inferred" && x.memoryId === "m1"));
  assert.ok(f.some((x) => x.reason.includes("asked 19 days ago")));
  assert.ok(f.some((x) => x.reason.includes("on 1 Mar 2027")));
  // One finding per record, even when several rules match it.
  assert.equal(f.filter((x) => x.itemId === items[2].id).length, 1);
});

test("forgetting: a memory already acted on is not flagged", () => {
  const mem: Memory = { id: "m1", content: "Passport expires in March", area_id: null, project_id: null, related_item_id: null, relevant_on: "2027-03-01", source_type: "manual", source_text: null, capture_id: null, confidence: 1, created_at: "" };
  const f = whatAmIForgetting(snap([item({ title: "Renew passport", due_date: "2027-02-01" })], [mem]));
  assert.equal(f.filter((x) => x.memoryId).length, 0);
});

test("briefing and weekly reset group without repeating", () => {
  const items = [
    item({ title: "Late", due_date: "2026-12-15" }),
    item({ title: "Today work", due_date: TODAY, area_id: "a-work" }),
    item({ title: "Rent", kind: "payment", due_date: "2026-12-24", amount: 950, currency: "EUR", recurrence: "monthly" }),
    item({ title: "Dinner Ana", due_date: "2026-12-23", area_id: "a-personal" }),
  ];
  const b = dailyBriefing(snap(items));
  assert.equal(b.overdue.length, 1);
  assert.equal(b.today[0].title, "Today work");
  assert.equal(b.moneyWeek[0].title, "Rent");
  const w = weeklyReset(snap(items));
  const all = [...w.mustDo, ...w.important, ...w.money, ...w.work, ...w.personal].map((i) => i.id);
  assert.equal(new Set(all).size, all.length);
  assert.deepEqual(w.moneyTotals, [{ currency: "EUR", total: 950 }]);
  assert.equal(w.personal[0].title, "Dinner Ana");
});

test("money radar: monthly commitments from recurring items", () => {
  const r = moneyRadar(snap([
    item({ title: "Rent", kind: "payment", amount: 900, currency: "EUR", recurrence: "monthly", due_date: "2027-01-01" }),
    item({ title: "Rent", kind: "payment", amount: 900, currency: "EUR", recurrence: "monthly", due_date: "2027-02-01" }),
    item({ title: "Car insurance", kind: "renewal", amount: 600, currency: "EUR", recurrence: "yearly", due_date: "2027-01-10" }),
  ]));
  assert.equal(r.recurring.length, 2);
  assert.deepEqual(r.monthlyCommitments, [{ currency: "EUR", total: 950 }]);
  assert.equal(r.upcomingLarge.length, 3);
});

import { answerWithRules } from "../lib/ai/assistant";

test("assistant rules: payments this week with totals and sources", () => {
  const s = snap([
    item({ title: "Rent", kind: "payment", due_date: "2026-12-24", amount: 950, currency: "EUR" }),
    item({ title: "Gym", kind: "payment", due_date: "2026-12-22", amount: 40, currency: "EUR" }),
    item({ title: "Far away", kind: "payment", due_date: "2027-03-01", amount: 10, currency: "EUR" }),
  ]);
  const a = answerWithRules("What do I need to pay this week?", s);
  assert.match(a.answer, /Gym[\s\S]*Rent/);
  assert.match(a.answer, /Known total: €990/);
  assert.equal(a.sources.length, 2);
  assert.ok(!a.answer.includes("Far away"));
});

test("assistant rules: waiting, project and search", () => {
  const s = snap([
    item({ title: "Italy — test cases", kind: "waiting", status: "waiting", follow_up_on: "2026-12-22", project_id: "p1" }),
    item({ title: "Consolidate nominations", project_id: "p1", due_date: "2026-12-28" }),
    item({ title: "Pay apartment insurance", kind: "payment", due_date: "2027-01-15" }),
  ]);
  s.projects = [{ id: "p1", name: "Automation EMEA", area_id: "a-work", description: null, status: "active", target_date: null, created_at: "", updated_at: "" }];
  assert.match(answerWithRules("What am I waiting for?", s).answer, /Italy/);
  assert.match(answerWithRules("What did I say I would do for Automation EMEA?", s).answer, /Consolidate nominations/);
  const ins = answerWithRules("When is my next insurance payment?", s);
  assert.match(ins.answer, /insurance/i);
  assert.equal(answerWithRules("Tell me about the zebra", s).answer, "I couldn't find anything about that in Nicole OS.");
});

test("assistant rules: payment windows follow the question", () => {
  const s = snap([
    item({ title: "Netflix", kind: "payment", due_date: "2027-01-03", amount: 15.99, currency: "EUR" }),
    item({ title: "Gym", kind: "payment", due_date: "2026-12-21", amount: 40, currency: "EUR" }),
  ]);
  assert.match(answerWithRules("What do I need to pay in the next 30 days?", s).answer, /next 30 days[\s\S]*Netflix/);
  assert.match(answerWithRules("Anything to pay in 14 days?", s).answer, /Netflix/);
  const t = answerWithRules("What do I pay tomorrow?", s).answer;
  assert.match(t, /Gym/);
  assert.ok(!t.includes("Netflix"));
});
