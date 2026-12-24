/**
 * Claude Project Sync — the import format.
 *
 * Nicole runs SYNC_PROMPT inside a Claude project; Claude answers in this format; she pastes
 * it into Nicole OS. The parser is deterministic (no AI needed), tolerant of headings with or
 * without colons, markdown #, bold, and bullet styles, and never drops a line silently.
 */

export const SYNC_HEADER = "NICOLE OS SYNC";

/** Section heading (normalised) → what it becomes. */
export const SECTIONS = {
  task: ["new tasks", "tasks", "to do", "todo", "to-dos", "actions", "action items", "next steps", "next actions"],
  done: ["done", "completed", "finished", "closed"],
  deadline: ["deadlines", "deadline", "due dates", "key dates"],
  milestone: ["milestones", "milestone", "phases", "timeline"],
  waiting: ["waiting for", "waiting on", "waiting", "pending from others", "blocked by others"],
  commitment: ["commitments", "commitment", "promises", "i promised", "i owe", "my commitments"],
  risk: ["risks", "risk", "issues", "concerns"],
  decision: ["decisions", "decision", "decided", "agreed"],
  dependency: ["dependencies", "dependency", "depends on"],
  recurring: ["recurring", "recurring obligations", "recurring tasks", "routines", "regular"],
  context: ["context", "important context", "project context", "facts", "notes", "key facts", "background"],
  status: ["status", "summary", "status update", "update"],
} as const;
export type SectionKind = keyof typeof SECTIONS;

export const SECTION_LABEL: Record<SectionKind, string> = {
  task: "New tasks", done: "Done", deadline: "Deadlines", milestone: "Milestones", waiting: "Waiting for",
  commitment: "Commitments", risk: "Risks", decision: "Decisions", dependency: "Dependencies",
  recurring: "Recurring", context: "Context", status: "Status",
};

/** The reusable prompt Nicole pastes into a Claude project (spec §15, plus the exact format). */
export const SYNC_PROMPT = `Prepare a Nicole OS Sync from this conversation. Extract only information that should persist in my personal operating system: tasks, deadlines, milestones, decisions, risks, dependencies, waiting-for items, commitments, recurring obligations and important project context. Do not include conversational noise. Return it in Nicole OS import format.

Nicole OS import format — plain text, exactly these headings, leave out empty sections:

NICOLE OS SYNC
PROJECT:
<project name>

NEW TASKS:
* <short action> — <date if known>
DONE:
* <task that is now finished>
DEADLINES:
* <what> — <date>
MILESTONES:
* <milestone> — <date or month>
WAITING FOR:
* <who> — <what> — <follow-up date if known>
COMMITMENTS:
* <what I promised> — to <person> — <date if known>
RISKS:
* <risk>
DECISIONS:
* <decision>
DEPENDENCIES:
* <what depends on what>
RECURRING:
* <obligation> — <every week / every month / …>
CONTEXT:
* <fact worth remembering>
STATUS:
<one or two sentences on where the project stands>

Rules: one item per line; dates as "28 Nov 2026" or "2026-11-28" (write a month like "February" if that's all that is known — don't invent a day); no confidential credentials or personal data of others beyond names.`;
