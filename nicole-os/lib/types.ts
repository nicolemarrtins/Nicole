// Domain types shared by client and server.

export const ITEM_KINDS = [
  "task", "deadline", "payment", "renewal", "appointment", "purchase",
  "follow_up", "commitment", "waiting", "milestone", "risk", "decision",
] as const;
export type ItemKind = (typeof ITEM_KINDS)[number];

export const ITEM_STATUSES = [
  "inbox", "planned", "next", "in_progress", "waiting", "completed", "cancelled",
] as const;
export type ItemStatus = (typeof ITEM_STATUSES)[number];

export const PRIORITIES = ["low", "medium", "high", "critical"] as const;
export type Priority = (typeof PRIORITIES)[number];

export const SOURCE_TYPES = [
  "manual", "voice", "gmail", "calendar", "bank", "claude_sync", "document", "ai_inferred",
] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

export const AREA_SLUGS = [
  "home", "money", "admin", "work", "pets", "personal", "self", "projects",
] as const;
export type AreaSlug = (typeof AREA_SLUGS)[number];

export const DEFAULT_AREAS: { slug: AreaSlug; name: string; emoji: string }[] = [
  { slug: "home", name: "Home", emoji: "🏠" },
  { slug: "money", name: "Money", emoji: "💰" },
  { slug: "admin", name: "Admin", emoji: "🧾" },
  { slug: "work", name: "Work", emoji: "💼" },
  { slug: "pets", name: "Pets", emoji: "🐶" },
  { slug: "personal", name: "Personal", emoji: "❤️" },
  { slug: "self", name: "Self", emoji: "✨" },
  { slug: "projects", name: "Projects", emoji: "📚" },
];

export const RECURRENCES = ["daily", "weekly", "biweekly", "monthly", "quarterly", "yearly"] as const;
export type Recurrence = (typeof RECURRENCES)[number];
export const RECURRENCE_LABEL: Record<Recurrence, string> = {
  daily: "Every day", weekly: "Every week", biweekly: "Every 2 weeks", monthly: "Every month",
  quarterly: "Every 3 months", yearly: "Every year",
};

export interface Area {
  id: string;
  slug: AreaSlug;
  name: string;
  emoji: string;
  sort_order: number;
}

export interface Project {
  id: string;
  area_id: string | null;
  name: string;
  description: string | null;
  status: "active" | "paused" | "done" | "archived";
  target_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface Item {
  id: string;
  kind: ItemKind;
  title: string;
  notes: string | null;
  area_id: string | null;
  project_id: string | null;
  due_date: string | null; // YYYY-MM-DD
  due_time: string | null; // HH:MM
  priority: Priority;
  status: ItemStatus;
  recurrence: Recurrence | null;
  amount: number | null;
  currency: string | null; // ISO 4217, e.g. EUR
  waiting_on: string | null;
  requested_on: string | null;
  follow_up_on: string | null;
  promised_to: string | null;
  source_type: SourceType;
  source_ref: string | null;
  source_text: string | null;
  capture_id: string | null;
  confidence: number | null;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface Memory {
  id: string;
  content: string;
  area_id: string | null;
  project_id: string | null;
  related_item_id: string | null;
  relevant_on: string | null;
  source_type: SourceType;
  source_text: string | null;
  capture_id: string | null;
  confidence: number | null;
  created_at: string;
}

export type CaptureStatus = "pending" | "proposed" | "processed" | "failed" | "discarded";

export interface Capture {
  id: string;
  raw_text: string;
  source_type: SourceType;
  source_ref: string | null;
  status: CaptureStatus;
  engine: "claude" | "rules" | null;
  extraction: unknown;
  error: string | null;
  created_at: string;
  processed_at: string | null;
}

/** A pasted Claude Project Sync, kept verbatim. preview holds the plan shown to Nicole. */
export interface SyncImport {
  id: string;
  project_id: string | null;
  raw_text: string;
  fingerprint: string | null;
  preview: unknown;
  status: "preview" | "applied" | "discarded";
  result: { created: number; updated: number; completed: number; memories: number; projects: number } | null;
  created_at: string;
  applied_at: string | null;
}

export type NewItem = Partial<Omit<Item, "id" | "created_at" | "updated_at">> & { title: string };
export type ItemPatch = Partial<Omit<Item, "id" | "created_at" | "updated_at">>;
export type NewMemory = Partial<Omit<Memory, "id" | "created_at">> & { content: string };
export type NewProject = Partial<Omit<Project, "id" | "created_at" | "updated_at">> & { name: string };
export type CapturePatch = Partial<Omit<Capture, "id" | "created_at">>;

export const KIND_LABEL: Record<ItemKind, string> = {
  task: "Task",
  deadline: "Deadline",
  payment: "Payment",
  renewal: "Renewal",
  appointment: "Appointment",
  purchase: "To buy",
  follow_up: "Follow-up",
  commitment: "Promise",
  waiting: "Waiting for",
  milestone: "Milestone",
  risk: "Risk",
  decision: "Decision",
};

export const STATUS_LABEL: Record<ItemStatus, string> = {
  inbox: "Inbox",
  planned: "Planned",
  next: "Next",
  in_progress: "In progress",
  waiting: "Waiting",
  completed: "Done",
  cancelled: "Cancelled",
};

export const OPEN_STATUSES: ItemStatus[] = ["inbox", "planned", "next", "in_progress", "waiting"];
export const isOpen = (i: Pick<Item, "status">) => OPEN_STATUSES.includes(i.status);
