import { z } from "zod";
import {
  CENTAVOS_MESSAGE,
  centavos,
  MAX_AMOUNT,
  paymentMethods,
} from "@/features/billing/schemas/billing.schema";
import { manilaToday } from "@/lib/utils/manila-time";
import { receiptClassifications } from "../lib/receipt";

const text = (max: number) => z.string().trim().max(max).default("");

/** What Generate AR asks for, as Record payment asks it; the buyer is an existing contact. */
export const receiptSchema = z
  .object({
    contactId: z.uuid({ error: "Pick the buyer." }),
    amount: z.coerce
      .number({ error: "Enter the amount received." })
      .min(0.01, "Enter the amount received.")
      .max(MAX_AMOUNT)
      .refine(centavos, CENTAVOS_MESSAGE),
    method: z.enum(paymentMethods, { error: "Select how it was paid." }),
    classification: z.enum(receiptClassifications).default("reservation"),
    referenceNo: text(120),
    bank: text(120),
    branch: text(120),
    notes: text(2000),
    paidOn: z.iso
      .date({ error: "Enter the payment date." })
      .refine((date) => date <= manilaToday(), "The payment date cannot be in the future."),
    developmentId: z.uuid().nullable().default(null),
    propertyId: z.uuid().nullable().default(null),
    unitIds: z.array(z.uuid()).max(50).default([]),
    parkingSlotIds: z.array(z.uuid()).max(50).default([]),
  })
  // Units and parking are picked inside one tower, which the action checks they belong to.
  .refine((value) => value.propertyId || (!value.unitIds.length && !value.parkingSlotIds.length), {
    message: "Pick the tower first.",
    path: ["propertyId"],
  });
export type ReceiptInput = z.input<typeof receiptSchema>;
