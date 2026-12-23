import { z } from "zod";
import { incentiveTypes } from "@/features/deals/lib/incentive";

/** A role's incentive, or none (`type: null`). A percent stays within 100; a target needs a win count. */
export const roleIncentiveSchema = z
  .discriminatedUnion("type", [
    z.object({ id: z.uuid(), type: z.null() }),
    z.object({
      id: z.uuid(),
      type: z.enum(incentiveTypes),
      amount: z.number().positive().max(9_999_999_999),
      target: z.number().int().min(1).max(1000).nullable(),
    }),
  ])
  .refine((value) => value.type !== "percent" || value.amount <= 100, {
    message: "Enter a percent up to 100.",
    path: ["amount"],
  })
  .refine((value) => value.type !== "target" || value.target !== null, {
    message: "Enter the number of sales.",
    path: ["target"],
  });

export type RoleIncentiveInput = z.input<typeof roleIncentiveSchema>;
