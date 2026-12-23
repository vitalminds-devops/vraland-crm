import { z } from "zod";
import { propertyTransactionTypes } from "@/features/properties/lib/constants";

const optionalMoney = z
  .union([z.coerce.number().min(0), z.literal(""), z.null()])
  .transform((value) => (value === "" ? null : value));

export const contactDealSchema = z.object({
  dealType: z.enum(propertyTransactionTypes),
  stageId: z.uuid(),
  amount: optionalMoney,
  expectedCommission: optionalMoney,
  expectedCloseDate: z.union([z.iso.date(), z.literal("")]).transform((value) => value || null),
  /** The stage when the form opened: the stage moves only when the user picked another one. */
  openedStageId: z.uuid().optional(),
});

export type ContactDealInput = z.input<typeof contactDealSchema>;

export const stageChangeSchema = z.object({
  dealId: z.uuid(),
  stageId: z.uuid(),
  // As long as a loss note (lostDealSchema), which Mark lost passes on as the move's note.
  note: z.string().trim().max(2000).optional().default(""),
  expectedUpdatedAt: z.iso.datetime().optional(),
});
export const lostDealSchema = z.object({
  dealId: z.uuid(),
  lostReasonId: z.uuid(),
  notes: z.string().trim().max(2000).optional().default(""),
});

export const stageApprovalSchema = z.object({
  requestId: z.uuid(),
  note: z.string().trim().max(500).optional().default(""),
});

export const dealDeleteSchema = z.object({ dealId: z.uuid() });

/** Recalculating a won opportunity's commission by today's rules. */
export const commissionRecalculationSchema = z.object({ dealId: z.uuid() });

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a date.");
/** Every won opportunity whose win date falls in the range, both ends included. */
export const commissionBulkRecalculationSchema = z
  .object({ from: isoDate, to: isoDate })
  .refine((range) => range.from <= range.to, {
    message: "The start date must be on or before the end date.",
    path: ["to"],
  });
