import { diffDays } from "@/lib/dates";
import { parseDate } from "@/lib/ai/dateparse";
import { parseAmount, parseRecurrence } from "@/lib/ai/money";
import { AREA_SLUGS, type AreaSlug, type Recurrence } from "@/lib/types";
import { SECTIONS, SYNC_HEADER, type SectionKind } from "./format";

export interface SyncEntry {
  key: string;              // stable within one paste: "<block>:<line>"
  section: SectionKind;
  project: string | null;
  text: string;             // the line as written (bullet removed) — kept as the source text
  title: string;
  due_date: string | null;
  due_time: string | null;
  when: string | null;      // an inexact date kept as written ("February", "Q1") — never turned into a day
  waiting_on: string | null;
  promised_to: string | null;
  recurrence: Recurrence | null;
  amount: number | null;
  currency: string | null;
  done: boolean;
  line: number;
}

export interface SyncBlock {
  project: string | null;
  area: AreaSlug | null;
  status: string | null;
  entries: SyncEntry[];
}

export interface Unparsed {
  line: number;
  text: string;
  reason: string;
}

export interface ParsedSync {
  /** True when the text has the header or at least one known section. */
  recognised: boolean;
  blocks: SyncBlock[];
  unparsed: Unparsed[];
}

const HEADINGS = new Map<string, SectionKind>(
  (Object.entries(SECTIONS) as [SectionKind, readonly string[]][]).flatMap(([k, names]) => names.map((n) => [n, k] as const)),
);
const META = new Set(["project", "area", "date", "updated", "as of"]);

const BULLET = /^(?:[-*•·–]\s+|\d+[.)]\s+)?(?:\[( |x|X)\]\s+)?/;
const SEP = /\s+[—–]\s+|\s+-\s+|\s*\|\s*/;
const MONTH = "(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const APPROX = new RegExp(
  `^(?:(?:early|mid|late|end of|beginning of|start of|by|before|in)\\s*-?\\s*)?(?:${MONTH}(?:\\s+\\d{4})?|q[1-4](?:\\s+\\d{4})?|h[12](?:\\s+\\d{4})?|(?:this|next) (?:week|month|quarter|year)|tbc|tbd)$`,
  "i",
);

function clean(line: string): string {
  return line.replace(/\*\*|__/g, "").replace(/^#{1,6}\s*/, "").replace(/\s+$/, "");
}

function normaliseHeading(s: string): string {
  return s.toLowerCase().replace(/[^a-z /'-]/g, "").replace(/\s+/g, " ").trim();
}

/** "28 Nov" in a sync written on 24 Dec means the one just gone, not next year's. */
function resolveYear(date: string, phrase: string, today: string): string {
  if (/\b\d{4}\b/.test(phrase)) return date;
  if (diffDays(date, today) > 300) {
    const [y, m, d] = date.split("-");
    return `${Number(y) - 1}-${m}-${d}`;
  }
  return date;
}

function dateFrom(segment: string, today: string): { date: string; time: string | null } | null {
  const s = segment.replace(/^(?:due|by|on|before|until|deadline|follow(?:-| )?up(?: on| by)?|date)\s*:?\s*/i, "").trim();
  if (!s) return null;
  const d = parseDate(s, today);
  if (!d.date) return null;
  // The date phrase must be (nearly) the whole segment, so "Build phase 2" isn't read as a date.
  const rest = d.matched.reduce((acc, m) => acc.replace(new RegExp(m.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), ""), s.toLowerCase());
  if (rest.replace(/[\s,.()]|\b(the|of|at)\b/g, "").length > 3) return null;
  return { date: resolveYear(d.date, s, today), time: d.time };
}

export function parseEntry(section: SectionKind, raw: string, ctx: { project: string | null; line: number; key: string; today: string; done?: boolean }): SyncEntry {
  const text = raw.trim();
  const e: SyncEntry = {
    key: ctx.key, section, project: ctx.project, text, title: text, due_date: null, due_time: null, when: null,
    waiting_on: null, promised_to: null, recurrence: null, amount: null, currency: null, done: Boolean(ctx.done) || section === "done", line: ctx.line,
  };
  const segments = text.split(SEP).map((s) => s.trim()).filter(Boolean);
  const titleParts: string[] = [];

  segments.forEach((seg, i) => {
    const kv = seg.match(/^(due|date|by|deadline|follow(?:-| )?up|owner|who|to|priority|when|repeats?)\s*:\s*(.+)$/i);
    if (i > 0 || kv) {
      const value = kv ? kv[2] : seg;
      const key = kv?.[1].toLowerCase() ?? "";
      if (/^(owner|who)$/.test(key)) { e.waiting_on = value; return; }
      if (key === "priority") return; // priority from Claude isn't trusted; importance is computed
      const toWho = (key === "to" ? `to ${value}` : value).match(/^(?:promised )?to\s+([A-Z][\w.'-]*(?:\s+[A-Z][\w.'-]*)*)$/);
      if (toWho && (section === "commitment" || key === "to")) { e.promised_to = toWho[1]; return; }
      const rec = parseRecurrence(value);
      if (rec && rec.matched.length >= value.trim().length - 4) {
        e.recurrence = rec.recurrence;
        const d = dateFrom(value, ctx.today);
        if (d && !e.due_date) e.due_date = d.date;
        return;
      }
      const d = dateFrom(value, ctx.today);
      if (d && !e.due_date) { e.due_date = d.date; e.due_time = d.time; return; }
      if (APPROX.test(value.trim())) { e.when = value.trim(); return; }
    }
    titleParts.push(seg);
  });

  // An inline date in the title itself: "Consolidate nominations by 28 Nov".
  if (!e.due_date && titleParts.length) {
    const t = titleParts[titleParts.length - 1];
    const m = t.match(/^(.*?)\s+(?:by|on|due|before|until)\s+(.+)$/i);
    if (m) {
      const d = dateFrom(m[2], ctx.today);
      if (d) {
        e.due_date = d.date;
        e.due_time = d.time;
        titleParts[titleParts.length - 1] = m[1];
      } else if (APPROX.test(m[2].trim())) {
        e.when = m[2].trim();
        titleParts[titleParts.length - 1] = m[1];
      }
    }
  }

  const money = parseAmount(text);
  if (money) { e.amount = money.amount; e.currency = money.currency; }

  if (section === "waiting" && titleParts.length >= 2 && !e.waiting_on) e.waiting_on = titleParts[0];
  if (section === "commitment" && !e.promised_to) {
    const m = titleParts.join(" — ").match(/\b(?:to|for)\s+([A-Z][\w'-]+(?:\s+[A-Z][\w'-]+)?)\s*$/);
    if (m) e.promised_to = m[1];
  }
  e.title = (titleParts.join(" — ") || text).replace(/[.;]\s*$/, "").slice(0, 300);
  return e;
}

/** Parse a Nicole OS Sync. Pure and deterministic. */
export function parseSync(input: string, today: string): ParsedSync {
  const lines = input.replace(/\r\n?/g, "\n").split("\n");
  const blocks: SyncBlock[] = [];
  const unparsed: Unparsed[] = [];
  let recognised = false;
  let block: SyncBlock = { project: null, area: null, status: null, entries: [] };
  let section: SectionKind | null = null;
  let unknownSection: string | null = null;
  let awaiting: "project" | "area" | null = null;

  const flush = () => {
    if (block.entries.length || block.project || block.status) blocks.push(block);
  };

  lines.forEach((rawLine, idx) => {
    const lineNo = idx + 1;
    const line = clean(rawLine);
    if (!line.trim() || /^[-=_*]{3,}$/.test(line.trim())) return;
    if (normaliseHeading(line).startsWith(SYNC_HEADER.toLowerCase())) {
      recognised = true;
      return;
    }

    // Heading: "NEW TASKS:", "New tasks", "PROJECT: Automation EMEA", "## Waiting for".
    const hm = line.match(/^\s*([A-Za-z][A-Za-z /'-]{1,40}?)\s*:\s*(.*)$/) ?? (BULLET.exec(line)?.[0] ? null : line.match(/^\s*([A-Za-z][A-Za-z /'-]{1,40})\s*$/));
    if (hm) {
      const name = normaliseHeading(hm[1]);
      const rest = (hm[2] ?? "").trim();
      const kind = HEADINGS.get(name);
      if (META.has(name)) {
        recognised = true;
        if (name === "project") {
          flush();
          block = { project: rest || null, area: null, status: null, entries: [] };
          section = null;
          awaiting = rest ? null : "project";
        } else if (name === "area") {
          const a = rest.toLowerCase() as AreaSlug;
          if (AREA_SLUGS.includes(a)) block.area = a;
          else if (!rest) awaiting = "area";
        }
        return;
      }
      if (kind) {
        recognised = true;
        section = kind;
        unknownSection = null;
        awaiting = null;
        if (rest) handleContent(rest, lineNo);
        return;
      }
      // A heading we don't know — markdown "#", a bold-only line, or ALL CAPS with a colon:
      // report it and the lines under it, rather than filing them in the wrong section.
      const looksLikeHeading = /^\s*#{1,6}\s/.test(rawLine) || /^\s*\*\*[^*]+\*\*:?\s*$/.test(rawLine) ||
        (hm[2] !== undefined && /^[A-Z][A-Z /'-]+$/.test(hm[1].trim()));
      if (looksLikeHeading && !rest) {
        section = null;
        unknownSection = hm[1].trim();
        unparsed.push({ line: lineNo, text: line.trim(), reason: `Unknown heading "${hm[1].trim()}"` });
        return;
      }
    }
    handleContent(line, lineNo);
  });

  function handleContent(line: string, lineNo: number) {
    const bulletMatch = BULLET.exec(line);
    const body = line.slice(bulletMatch?.[0].length ?? 0).trim();
    if (!body) return;
    if (awaiting === "project") {
      block.project = body.replace(/[.:]$/, "");
      awaiting = null;
      return;
    }
    if (awaiting === "area") {
      const a = body.toLowerCase() as AreaSlug;
      if (AREA_SLUGS.includes(a)) block.area = a;
      awaiting = null;
      return;
    }
    if (!section) {
      unparsed.push({ line: lineNo, text: line.trim(), reason: unknownSection ? `Under unknown heading "${unknownSection}"` : "Not under a heading" });
      return;
    }
    if (section === "status") {
      block.status = block.status ? `${block.status} ${body}` : body;
      return;
    }
    block.entries.push(parseEntry(section, body, {
      project: block.project, line: lineNo, key: `${blocks.length}:${lineNo}`, today,
      done: bulletMatch?.[1]?.toLowerCase() === "x",
    }));
  }

  flush();
  // Entries were parsed before a late PROJECT line? Give them the block's project.
  for (const b of blocks) for (const e of b.entries) e.project = b.project;
  return { recognised, blocks, unparsed };
}

/** A fingerprint of the content, so pasting the same sync twice is noticed. */
export function syncFingerprint(input: string): string {
  const norm = input.toLowerCase().replace(/\s+/g, " ").trim();
  let h = 2166136261;
  for (let i = 0; i < norm.length; i++) {
    h ^= norm.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, "0") + norm.length.toString(16);
}

