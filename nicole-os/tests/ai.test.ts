import { test } from "node:test";
import assert from "node:assert/strict";
import { parseDate } from "../lib/ai/dateparse";
import { heuristicExtract } from "../lib/ai/heuristic";
import { sanitizeExtraction } from "../lib/ai/extract";
import { findDuplicate, similarity } from "../lib/dedupe";
import type { Area, Item, Memory } from "../lib/types";

const TODAY = "2026-12-18"; // a Friday

test("relative dates", () => {
  assert.equal(parseDate("call bank tomorrow", TODAY).date, "2026-12-19");
  assert.equal(parseDate("buy dog food Saturday", TODAY).date, "2026-12-19");
  assert.equal(parseDate("do it friday", TODAY).date, "2026-12-18");
  assert.equal(parseDate("next friday", TODAY).date, "2026-12-25");
  assert.equal(parseDate("in 3 days", TODAY).date, "2026-12-21");
  assert.equal(parseDate("by end of month", TODAY).date, "2026-12-31");
  assert.equal(parseDate("next week", TODAY).date, "2026-12-21");
});

test("absolute dates roll into next year when past", () => {
  assert.equal(parseDate("expires on 15 December", TODAY).date, "2027-12-15");
  assert.equal(parseDate("nominations 28 Nov", TODAY).date, "2027-11-28");
  assert.equal(parseDate("due 2 January", TODAY).date, "2027-01-02");
  assert.equal(parseDate("on December 22nd", TODAY).date, "2026-12-22");
  assert.equal(parseDate("on 30/12", TODAY).date, "2026-12-30");
  assert.equal(parseDate("2027-03-01", TODAY).date, "2027-03-01");
});

test("times", () => {
  const m = parseDate("call the insurance company after work tomorrow", TODAY);
  assert.equal(m.date, "2026-12-19");
  assert.equal(m.time, "18:00");
  assert.equal(parseDate("dentist at 3pm monday", TODAY).time, "15:00");
  assert.equal(parseDate("meeting 14:30", TODAY).time, "14:30");
});

test("vague dates are ambiguous, not guessed", () => {
  const m = parseDate("pay insurance next month", TODAY);
  assert.equal(m.date, null);
  assert.equal(m.ambiguous, true);
  assert.equal(m.approximate, "2027-01");
  const may = parseDate("rate ends in May", TODAY);
  assert.equal(may.date, null);
  assert.equal(may.approximate, "2027-05");
});

const areas: Area[] = ["home", "money", "admin", "work", "pets", "personal", "self", "projects"].map(
  (slug, i) => ({ id: `a-${slug}`, slug: slug as Area["slug"], name: slug, emoji: "", sort_order: i }),
);
const slugById = Object.fromEntries(areas.map((a) => [a.id, a.slug]));
const rules = (t: string, projects: { id: string; name: string; area_id: string | null }[] = []) =>
  heuristicExtract(t, TODAY, projects, slugById);

test("rules: payment with vague date asks", () => {
  const r = rules("I need to pay something for the insurance next month.");
  assert.equal(r.items[0].type, "payment");
  assert.equal(r.items[0].area, "money");
  assert.equal(r.items[0].due_date, null);
  assert.equal(r.items[0].title, "Pay something for the insurance");
  assert.ok(r.questions.some((q) => q.field === "due_date"));
  assert.ok(r.questions.some((q) => q.question === "Which insurance?"));
});

test("rules: renewal without date asks which and when", () => {
  const r = rules("I need to renew my insurance");
  assert.equal(r.items[0].type, "renewal");
  assert.equal(r.items[0].area, "admin");
  assert.deepEqual(r.questions.map((q) => q.question).sort(), ["Which insurance?", "When is it due?"].sort());
});

test("rules: qualified insurance with date asks nothing", () => {
  const r = rules("My apartment insurance expires on 15 December");
  assert.equal(r.items[0].type, "renewal");
  assert.equal(r.items[0].due_date, "2027-12-15");
  assert.equal(r.questions.length, 0);
});

test("rules: remind me / ask", () => {
  const r = rules("Remind me to ask Italy for the test cases");
  assert.equal(r.items[0].type, "task");
  assert.equal(r.items[0].title, "Ask Italy for the test cases");
  assert.equal(r.items[0].area, "work");
});

test("rules: pets & purchase with weekday", () => {
  const r = rules("Buy dog food Saturday.");
  assert.equal(r.items[0].type, "purchase");
  assert.equal(r.items[0].area, "pets");
  assert.equal(r.items[0].due_date, "2026-12-19");
  assert.equal(r.items[0].title, "Buy dog food");
});

test("rules: facts are not tasks", () => {
  const r = rules("Remember that my mortgage fixed rate ends in May.");
  assert.equal(r.items[0].type, "fact");
  assert.match(r.items[0].title, /mortgage fixed rate ends in May/);
  assert.equal(r.items[0].due_date, "2027-05-01");
  assert.equal(r.questions.length, 0);
  assert.equal(rules("I think my mortgage rate changes next year").items[0].type, "fact");
});

test("rules: waiting for and promises", () => {
  const w = rules("Waiting for Italy to send test cases");
  assert.equal(w.items[0].type, "waiting");
  assert.equal(w.items[0].waiting_on, "Italy");
  assert.equal(w.items[0].title, "Italy — send test cases");
  const w2 = rules("Waiting for Italy to send test cases, follow up Monday");
  assert.equal(w2.items[0].title, "Italy — send test cases");
  assert.equal(w2.items[0].follow_up_on, "2026-12-21");
  const p = rules("I promised Sarah I would send this.");
  assert.equal(p.items[0].type, "commitment");
  assert.equal(p.items[0].promised_to, "Sarah");
  assert.equal(p.items[0].area, "personal");
  assert.equal(p.items[0].title, "Send this for Sarah");
});

test("rules: project match sets area", () => {
  const r = rules("Consolidate nominations for Automation EMEA by Friday", [
    { id: "p1", name: "Automation EMEA", area_id: "a-work" },
  ]);
  assert.equal(r.items[0].project, "Automation EMEA");
  assert.equal(r.items[0].area, "work");
});

test("rules: several lines become several items", () => {
  const r = rules("Book the vet\nCall bank tomorrow\nBirthday present for Ana");
  assert.equal(r.items.length, 3);
  assert.equal(r.items[0].area, "pets");
  assert.equal(r.items[1].due_date, "2026-12-19");
  assert.equal(r.items[2].area, "personal");
  assert.equal(r.items[2].type, "purchase");
});

test("dedupe: same obligation from two sources", () => {
  const s = similarity(
    { title: "Pay electricity bill", due_date: "2026-11-30", kind: "payment" },
    { title: "Electricity bill due", due_date: "2026-11-30", kind: "payment" },
  );
  assert.ok(s >= 0.62, `score ${s}`);
});

test("dedupe: different month is a different obligation", () => {
  const s = similarity(
    { title: "Pay electricity bill", due_date: "2026-11-30" },
    { title: "Pay electricity bill", due_date: "2027-01-30" },
  );
  assert.ok(s < 0.62, `score ${s}`);
});

test("dedupe: unrelated items don't match", () => {
  const existing = [
    { id: "1", title: "Call bank about mortgage", due_date: null, kind: "task" as const },
    { id: "2", title: "Buy dog food", due_date: null, kind: "purchase" as const },
  ];
  assert.equal(findDuplicate({ title: "Call the vet", kind: "task" }, existing), null);
  assert.equal(findDuplicate({ title: "Buy dog food", kind: "purchase" }, existing)?.id, "2");
  assert.equal(findDuplicate({ title: "Call the bank", kind: "task" }, existing)?.id, "1");
});

test("sanitize: invalid dates dropped, known date fills missing one, question removed", () => {
  const mem: Memory = {
    id: "m1", content: "Apartment insurance expires", area_id: null, project_id: null,
    related_item_id: null, relevant_on: "2027-01-15", source_type: "manual", source_text: null,
    capture_id: null, confidence: 1, created_at: "",
  };
  const out = sanitizeExtraction(
    {
      items: [
        {
          type: "renewal", title: "Renew apartment insurance", notes: null, area: "admin", project: "Nope",
          due_date: null, due_time: "25:99", priority: "medium", waiting_on: null, promised_to: null,
          follow_up_on: "2026-02-31", amount: null, currency: null, recurrence: null, confidence: 7,
        },
      ],
      questions: [{ item_index: 0, field: "due_date", question: "When is it due?" }, { item_index: 5, field: "other", question: "x" }],
    },
    { today: TODAY, timezone: "UTC", areas, projects: [], openItems: [] as Item[], memories: [mem] },
  );
  assert.equal(out.items[0].due_date, "2027-01-15");
  assert.equal(out.items[0].due_time, null);
  assert.equal(out.items[0].follow_up_on, null);
  assert.equal(out.items[0].project_id, null);
  assert.equal(out.items[0].confidence, 1);
  assert.equal(out.questions.length, 0);
});

import { parseAmount, parseRecurrence } from "../lib/ai/money";
import { addMonths, nextOccurrence } from "../lib/recurrence";

test("amounts", () => {
  assert.deepEqual(parseAmount("pay €120 for insurance")?.amount, 120);
  assert.equal(parseAmount("Netflix 12,99€ monthly")?.amount, 12.99);
  assert.equal(parseAmount("rent 1.250,00 eur")?.amount, 1250);
  assert.equal(parseAmount("$1,200.50 tax")?.currency, "USD");
  assert.equal(parseAmount("£30 gym")?.currency, "GBP");
  assert.equal(parseAmount("call at 15:00 on 30/12"), null);
});

test("recurrence", () => {
  assert.equal(parseRecurrence("pay rent every month")?.recurrence, "monthly");
  assert.equal(parseRecurrence("gym fee monthly")?.recurrence, "monthly");
  assert.equal(parseRecurrence("car insurance annually")?.recurrence, "yearly");
  assert.equal(parseRecurrence("water plants every friday")?.recurrence, "weekly");
  assert.equal(parseRecurrence("call bank tomorrow"), null);
});

test("next occurrence clamps month ends", () => {
  assert.equal(addMonths("2027-01-31", 1), "2027-02-28");
  assert.equal(nextOccurrence("2026-12-20", "monthly"), "2027-01-20");
  assert.equal(nextOccurrence("2026-12-20", "yearly"), "2027-12-20");
  assert.equal(nextOccurrence("2026-12-20", "biweekly"), "2027-01-03");
});

test("rules: recurring subscription with amount", () => {
  const r = rules("Netflix €12.99 every month on the 5th");
  assert.equal(r.items[0].type, "payment");
  assert.equal(r.items[0].amount, 12.99);
  assert.equal(r.items[0].currency, "EUR");
  assert.equal(r.items[0].recurrence, "monthly");
  assert.equal(r.items[0].due_date, "2027-01-05");
  assert.equal(r.items[0].title, "Netflix");
});

test("rules: rent on the 1st", () => {
  const r = rules("Pay rent 950 euros on the 1st of every month");
  assert.equal(r.items[0].type, "payment");
  assert.equal(r.items[0].amount, 950);
  assert.equal(r.items[0].due_date, "2027-01-01");
  assert.equal(r.items[0].recurrence, "monthly");
  assert.equal(r.items[0].title, "Pay rent");
});
