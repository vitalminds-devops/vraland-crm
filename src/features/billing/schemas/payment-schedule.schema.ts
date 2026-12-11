import { z } from "zod";
import { MAX_SCHEDULE_ROWS } from "../lib/payment-schedule";
import { CENTAVOS_MESSAGE, centavos, MAX_AMOUNT } from "./billing.schema";

export const scheduleRowSchema = z.object({
  label: z.string().trim().min(1, "Name each payment, e.g. Month 1.").max(60),
  dueOn: z.iso.date({ error: "Enter the due date." }),
  amount: z.coerce
    .number({ error: "Enter the amount due." })
    // 0 is allowed: a line priced at ₱0, or a month that only carries the MCC.
    .min(0, "The amount cannot be negative.")
    .max(MAX_AMOUNT)
    .refine(centavos, CENTAVOS_MESSAGE),
});

export const paymentScheduleSchema = z.object({
  dealId: z.uuid(),
  /** The unit or parking slot (bill line) the schedule is for. */
  billItemId: z.uuid(),
  /** Its MCC paid with the Balance instead of spread over the monthly payments. */
  miscOnBalance: z.boolean().default(false),
  rows: z
    .array(scheduleRowSchema)
    .min(1, "Add at least one payment.")
    .max(MAX_SCHEDULE_ROWS, `A schedule can have at most ${MAX_SCHEDULE_ROWS} payments.`),
});
