import { z } from "zod";
import { isValidISODate, isValidTime } from "@/lib/dates";
import { ITEM_KINDS, ITEM_STATUSES, PRIORITIES, RECURRENCES } from "@/lib/types";

const date = z.string().refine(isValidISODate, "Invalid date").nullable();
const time = z.string().refine(isValidTime, "Invalid time").nullable();
const shortText = (n: number) => z.string().trim().max(n).nullable();

export const ItemFields = z.object({
  kind: z.enum(ITEM_KINDS),
  title: z.string().trim().min(1).max(500),
  notes: shortText(5000),
  area_id: z.string().max(64).nullable(),
  project_id: z.string().max(64).nullable(),
  due_date: date,
  due_time: time,
  priority: z.enum(PRIORITIES),
  status: z.enum(ITEM_STATUSES),
  waiting_on: shortText(200),
  requested_on: date,
  follow_up_on: date,
  promised_to: shortText(200),
  recurrence: z.enum(RECURRENCES).nullable(),
  amount: z.number().finite().min(-1e9).max(1e9).nullable(),
  currency: z.string().regex(/^[A-Z]{3}$/).nullable(),
});

export const ItemPatchSchema = ItemFields.partial().strict();
export const ItemCreateSchema = ItemFields.partial().required({ title: true }).strict();
