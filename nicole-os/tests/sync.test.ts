import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { parseSync } from "../lib/sync/parse";
import { planCounts, planSync } from "../lib/sync/plan";
import type { Item, Project } from "../lib/types";

const TODAY = "2026-12-24";

// The example from the brief, verbatim layout.
const SPEC_EXAMPLE = `PROJECT:
Automation EMEA

NEW TASKS:

* Contact regional stakeholders
* Consolidate nominations

DEADLINES:

* Stakeholder nominations — 28 Nov

MILESTONES:

* Build phase — February

WAITING FOR:

* Country Managers — test cases

RISKS:

* Missing country nominations

DECISIONS:

* Regional validation required
`;

const MESSY = `Here's your sync:

**NICOLE OS SYNC**

## Project: Automation EMEA
Area: work

### New tasks
- [ ] Consolidate nominations by 9 Jan
- Send status deck to Marco — 2027-01-08
### Done
- [x] Contact regional stakeholders
### Waiting for
- Italy — test cases — follow up: 5 Jan
### Commitments
- Share the nominations template — to Sofia — by Friday
### Recurring
- Steering committee update — every month
### Context
- Budget approved: €45,000
### Next quarter ideas
- Maybe a second pilot country
### Status
On track; nominations are the critical path.

PROJECT: Office move
DEADLINES: Return keys — 31 Jan
`;

test("sync parser: the brief's example", () => {
  const p = parseSync(SPEC_EXAMPLE, TODAY);
  assert.ok(p.recognised);
  assert.equal(p.unparsed.length, 0);
  assert.equal(p.blocks.length, 1);
  assert.equal(p.blocks[0].project, "Automation EMEA");
  const by = (s: string) => p.blocks[0].entries.filter((e) => e.section === s);
  assert.deepEqual(by("task").map((e) => e.title), ["Contact regional stakeholders", "Consolidate nominations"]);
  assert.equal(by("deadline")[0].title, "Stakeholder nominations");
  assert.equal(by("deadline")[0].due_date, "2026-11-28", "a date just gone is this year's, not next year's");
  assert.equal(by("milestone")[0].due_date, null, "a month alone is never turned into a day");
  assert.equal(by("milestone")[0].when, "February");
  assert.equal(by("waiting")[0].waiting_on, "Country Managers");
  assert.equal(by("risk")[0].title, "Missing country nominations");
  assert.equal(by("decision")[0].title, "Regional validation required");
});

test("sync parser: markdown, checkboxes, fields, two projects, nothing dropped", () => {
  const p = parseSync(MESSY, TODAY);
  assert.equal(p.blocks.length, 2);
  const [a, b] = p.blocks;
  assert.equal(a.area, "work");
  assert.equal(a.status, "On track; nominations are the critical path.");
  const e = (t: string) => a.entries.find((x) => x.title.startsWith(t))!;
  assert.equal(e("Consolidate").due_date, "2027-01-09");
  assert.equal(e("Send status deck").due_date, "2027-01-08");
  assert.ok(e("Contact regional").done);
  assert.equal(e("Italy").waiting_on, "Italy");
  assert.equal(e("Italy").due_date, "2027-01-05");
  assert.equal(e("Share the nominations").promised_to, "Sofia");
  assert.equal(e("Steering").recurrence, "monthly");
  assert.equal(e("Budget").amount, 45000);
  assert.equal(b.project, "Office move");
  assert.equal(b.entries[0].due_date, "2027-01-31");
  // The preamble and the unknown section are reported, not silently lost or misfiled.
  assert.deepEqual(p.unparsed.map((u) => u.line), [1, 21, 22]);
  assert.ok(!a.entries.some((x) => x.title.includes("second pilot")));
});

const now = "2026-12-20T09:00:00Z";
let n = 0;
const item = (x: Partial<Item>): Item => ({
  id: `i${++n}`, kind: "task", title: "Thing", notes: null, area_id: null, project_id: null, due_date: null, due_time: null,
  priority: "medium", status: "planned", recurrence: null, amount: null, currency: null, waiting_on: null, requested_on: null,
  follow_up_on: null, promised_to: null, source_type: "claude_sync", source_ref: null, source_text: null, capture_id: null,
  confidence: 0.9, created_at: now, updated_at: now, completed_at: null, ...x,
});

test("sync planner: duplicates, updates, done, completed, stale", () => {
  const proj: Project = { id: "p1", area_id: "a-work", name: "Automation EMEA", description: null, status: "active", target_date: null, created_at: now, updated_at: now };
  const items = [
    item({ title: "Consolidate nominations", project_id: "p1" }),                                  // → update (date)
    item({ title: "Contact regional stakeholders", project_id: "p1" }),                            // → complete
    item({ title: "Send status deck to Marco", project_id: "p1", due_date: "2027-01-08" }),        // → unchanged
    item({ title: "Book workshop venue", project_id: "p1" }),                                      // → stale (left open)
    item({ title: "Share the nominations template", project_id: "p1", status: "completed", completed_at: now }), // → skip
  ];
  const plan = planSync(parseSync(MESSY, TODAY), { items, memories: [], projects: [proj], areaSlugById: { "a-work": "work" } });
  const row = (t: string) => plan.rows.find((r) => r.title.startsWith(t))!;

  assert.equal(plan.projects[0].existingId, "p1");
  assert.equal(plan.projects[1].existingId, null, "Office move is new");
  assert.equal(row("Consolidate").action, "update");
  assert.deepEqual(row("Consolidate").changes, [{ field: "due_date", from: null, to: "2027-01-09" }]);
  assert.equal(row("Contact regional").action, "complete");
  assert.equal(row("Send status deck").action, "unchanged");
  assert.equal(row("Send status deck").include, false);
  assert.equal(row("Share the nominations").action, "skip");
  assert.match(row("Share the nominations").reason, /completed/);
  const stale = plan.rows.find((r) => r.section === "stale")!;
  assert.equal(stale.title, "Book workshop venue");
  assert.equal(stale.include, false, "never marked done unless Nicole ticks it");
  assert.equal(row("Italy").kind, "waiting");
  assert.equal(row("Italy").fields.follow_up_on, "2027-01-05");
  assert.equal(row("Budget").kind, "fact");

  const counts = Object.fromEntries(planCounts(plan).map((c) => [c.label, c.n]));
  assert.equal(counts["update"], 1);
  assert.equal(counts["marked done"], 1);
  assert.equal(counts["already in Nicole OS"], 1);
});

test("sync apply: creates with source tracking, then a second paste changes nothing", async () => {
  process.env.NICOLE_DATA_DIR = mkdtempSync(path.join(tmpdir(), "nos-sync-"));
  const { LocalStore } = await import("../lib/store/local");
  const { applySync, previewSync } = await import("../lib/sync/apply");
  const store = new LocalStore();

  // Something Nicole already captured by hand: the sync must not duplicate it.
  await store.createItem({ title: "Consolidate the nominations", kind: "task" });

  const { imp, preview } = await previewSync(store, SPEC_EXAMPLE, TODAY);
  assert.equal((await store.listItems({})).length, 1, "preview changes nothing");
  const consolidate = preview.plan.rows.find((r) => r.title === "Consolidate nominations")!;
  assert.notEqual(consolidate.action, "create", "recognised as the item already captured");
  const counts = Object.fromEntries(planCounts(preview.plan).map((c) => [c.label, c.n]));
  assert.equal(counts["task"], 1);
  assert.equal(counts["deadline"], 1);
  assert.equal(counts["milestone"], 1);
  assert.equal(counts["waiting-for item"], 1);
  assert.equal(counts["risk"], 1);
  assert.equal(counts["decision"], 1);

  const result = await applySync(store, imp, preview.plan.rows.filter((r) => r.include).map((r) => r.key), TODAY);
  assert.equal(result.projects, 1);
  assert.equal(result.created, 6);
  const items = await store.listItems({});
  const project = (await store.listProjects())[0];
  assert.equal(project.name, "Automation EMEA");
  const deadline = items.find((i) => i.kind === "deadline")!;
  assert.equal(deadline.source_type, "claude_sync");
  assert.equal(deadline.source_ref, `sync:${imp.id}`);
  assert.equal(deadline.source_text, "Automation EMEA: Stakeholder nominations — 28 Nov");
  assert.equal(deadline.project_id, project.id);
  assert.equal(items.find((i) => i.kind === "milestone")!.notes, "When: February (not an exact date)");
  assert.equal(items.find((i) => i.kind === "waiting")!.status, "waiting");
  assert.equal((await store.getImport(imp.id))!.status, "applied");

  const again = await previewSync(store, SPEC_EXAMPLE, TODAY);
  assert.ok(again.preview.duplicateOf, "the same text is recognised as already imported");
  assert.deepEqual(again.preview.plan.rows.filter((r) => r.include).map((r) => `${r.title}:${r.action}:${r.reason}`), [], "nothing is ticked the second time");
  const r2 = await applySync(store, again.imp, again.preview.plan.rows.map((r) => r.key), TODAY);
  assert.equal(r2.created, 0);
  assert.equal((await store.listItems({})).length, items.length, "no duplicates");
});

test("briefing counts imported updates; forgetting cites Claude Sync and flags stale syncs", async () => {
  const { dailyBriefing, whatAmIForgetting } = await import("../lib/intelligence");
  const area = { id: "a-work", slug: "work" as const, name: "Work", emoji: "💼", sort_order: 4 };
  const proj: Project = { id: "p1", area_id: "a-work", name: "Automation EMEA", description: null, status: "active", target_date: null, created_at: now, updated_at: now };
  const old = "2026-11-20T10:00:00Z";
  const items = [
    item({ title: "Missing country nominations", kind: "risk", project_id: "p1", status: "inbox", created_at: "2026-12-23T10:00:00Z" }),
    item({ title: "Stakeholder nominations", kind: "deadline", project_id: "p1", due_date: "2026-12-20" }),
  ];
  const imp = (id: string, applied: string, project_id = "p1") => ({
    id, project_id, raw_text: "", fingerprint: id, preview: null, status: "applied" as const,
    result: { created: 2, updated: 0, completed: 0, memories: 0, projects: 0 }, created_at: applied, applied_at: applied,
  });
  const snap = { today: TODAY, items, memories: [], captures: [], projects: [proj], areas: [area], imports: [imp("x", "2026-12-24T08:00:00Z"), imp("y", old)] };
  const b = dailyBriefing(snap);
  assert.deepEqual(b.workUpdates, { count: 1, projects: ["Automation EMEA"] });

  const f = whatAmIForgetting(snap);
  const overdue = f.find((x) => x.title === "Stakeholder nominations")!;
  assert.match(overdue.reason, /Source: Claude Sync/);
  assert.equal(f.find((x) => x.title === "Missing country nominations")!.certainty, "possible");

  const stale = whatAmIForgetting({ ...snap, imports: [imp("y", old)] }).find((x) => x.projectId === "p1");
  assert.equal(stale?.certainty, "inferred");
  assert.match(stale!.reason, /Last Claude Sync was 34 days ago/);
});

test("sync planner: kinds must be compatible to count as duplicates", async () => {
  const { compatible } = await import("../lib/sync/plan");
  assert.ok(compatible("task", "follow_up"));
  assert.ok(compatible("deadline", "milestone"));
  assert.ok(compatible("risk", "risk"));
  assert.ok(!compatible("risk", "milestone"), "“Build phase depends on…” is not the milestone “Build phase”");
  assert.ok(!compatible("milestone", "task"));
  assert.ok(!compatible("decision", "task"));
  const proj: Project = { id: "p1", area_id: null, name: "Automation EMEA", description: null, status: "active", target_date: null, created_at: now, updated_at: now };
  const plan = planSync(parseSync("PROJECT: Automation EMEA\nDEPENDENCIES:\n* Build phase depends on IT sandbox access", TODAY),
    { items: [item({ title: "Build phase", kind: "milestone", project_id: "p1" })], memories: [], projects: [proj], areaSlugById: {} });
  assert.equal(plan.rows[0].action, "create");
});
