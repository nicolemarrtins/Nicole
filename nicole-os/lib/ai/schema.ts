import { z } from "zod";
import { AREA_SLUGS, ITEM_KINDS, PRIORITIES, RECURRENCES, type Recurrence } from "@/lib/types";

/** "fact" means fact memory (something to know); every other type is an action item. */
export const PROPOSAL_TYPES = [...ITEM_KINDS, "fact"] as const;
export type ProposalType = (typeof PROPOSAL_TYPES)[number];

/**
 * Schema sent to Claude as the structured-output format. Kept free of numeric
 * bounds and regexes (not all are supported by structured outputs); the
 * stricter checks happen in `sanitizeExtraction`.
 */
export const ExtractionSchema = z.object({
  items: z.array(
    z.object({
      type: z.enum(PROPOSAL_TYPES),
      title: z.string().describe("Short imperative title for actions; the fact itself for facts."),
      notes: z.string().nullable(),
      area: z.enum(AREA_SLUGS).nullable(),
      project: z.string().nullable().describe("Exact name of an existing project, or null."),
      due_date: z.string().nullable().describe("YYYY-MM-DD, only if the date is clear."),
      due_time: z.string().nullable().describe("HH:MM 24h, only if stated."),
      priority: z.enum(PRIORITIES),
      waiting_on: z.string().nullable(),
      promised_to: z.string().nullable(),
      follow_up_on: z.string().nullable().describe("YYYY-MM-DD"),
      amount: z.number().nullable().describe("Money amount if stated, else null"),
      currency: z.string().nullable().describe("ISO 4217 code like EUR, only if amount is stated"),
      recurrence: z.enum(RECURRENCES).nullable().describe("Only if the text says it repeats"),
      confidence: z.number().describe("0 to 1"),
    }),
  ),
  questions: z.array(
    z.object({
      item_index: z.number(),
      field: z.enum(["title", "due_date", "area", "project", "other"]),
      question: z.string(),
    }),
  ),
});
export type Extraction = z.infer<typeof ExtractionSchema>;

export interface ProposedItem {
  type: ProposalType;
  title: string;
  notes: string | null;
  area: (typeof AREA_SLUGS)[number] | null;
  project_id: string | null;
  project_name: string | null;
  due_date: string | null;
  due_time: string | null;
  priority: (typeof PRIORITIES)[number];
  waiting_on: string | null;
  promised_to: string | null;
  follow_up_on: string | null;
  amount: number | null;
  currency: string | null;
  recurrence: Recurrence | null;
  confidence: number;
  duplicate: { id: string; title: string; due_date: string | null; score: number } | null;
}

export interface ProposalQuestion {
  item_index: number;
  field: "title" | "due_date" | "area" | "project" | "other";
  question: string;
}

export interface Proposal {
  engine: "claude" | "rules";
  items: ProposedItem[];
  questions: ProposalQuestion[];
  notice: string | null; // e.g. "Claude unavailable — used rules"
}

/** What the client sends back when Nicole confirms. */
export const ConfirmSchema = z.object({
  items: z
    .array(
      z.object({
        action: z.enum(["create", "merge", "skip"]),
        merge_into: z.string().nullable().optional(),
        type: z.enum(PROPOSAL_TYPES),
        title: z.string().trim().min(1).max(500),
        notes: z.string().max(5000).nullable().optional(),
        area: z.enum(AREA_SLUGS).nullable().optional(),
        project_id: z.string().nullable().optional(),
        new_project_name: z.string().trim().max(200).nullable().optional(),
        due_date: z.string().nullable().optional(),
        due_time: z.string().nullable().optional(),
        priority: z.enum(PRIORITIES).optional(),
        waiting_on: z.string().max(200).nullable().optional(),
        promised_to: z.string().max(200).nullable().optional(),
        follow_up_on: z.string().nullable().optional(),
        amount: z.number().finite().min(-1e9).max(1e9).nullable().optional(),
        currency: z.string().regex(/^[A-Z]{3}$/).nullable().optional(),
        recurrence: z.enum(RECURRENCES).nullable().optional(),
        confidence: z.number().min(0).max(1).nullable().optional(),
      }),
    )
    .max(30),
});
export type ConfirmInput = z.infer<typeof ConfirmSchema>;
