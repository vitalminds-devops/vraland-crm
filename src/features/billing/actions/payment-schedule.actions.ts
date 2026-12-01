"use server";

import { and, asc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { auditLogs, billScheduleRows, bills } from "@/db/schema";
import { permissionDenied } from "@/lib/errors";
import { logError } from "@/lib/logger";
import { canAccessResource, requireAuthorizationContext } from "@/lib/permissions/authorization";
import { canManageBilling } from "@/lib/permissions/policy";
import {
  databaseFailure,
  failure,
  notFoundFailure,
  success,
  validationFailure,
  validationFailureFromZod,
  type ActionResult,
} from "@/lib/types/action-result";
import { formatAmount, toAmount, toCents } from "@/lib/utils/money";
import { billTotal } from "../lib/deal-payment";
import { scheduleCents } from "../lib/payment-schedule";
import { paymentScheduleSchema } from "../schemas/payment-schedule.schema";

/** Replaces the bill's payment schedule; its rows must add up to the bill total. */
export async function savePaymentSchedule(input: unknown): Promise<ActionResult<{ id: string }>> {
  const context = await requireAuthorizationContext();
  if (!canManageBilling(context))
    return failure(permissionDenied("You don't have permission to manage billing."));
  const parsed = paymentScheduleSchema.safeParse(input);
  if (!parsed.success) return validationFailureFromZod(parsed.error);
  const { dealId } = parsed.data;
  const rows = parsed.data.rows.map((row) => ({ ...row, amount: toAmount(row.amount) }));

  try {
    if (!(await canAccessResource(context, { type: "deal", id: dealId })))
      return notFoundFailure("Opportunity");
    const outcome = await db.transaction(async (tx) => {
      // Locked so a bill edit can't change the total between the check and the write.
      const [bill] = await tx
        .select({ id: bills.id, total: billTotal })
        .from(bills)
        .where(and(eq(bills.dealId, dealId), eq(bills.organizationId, context.organizationId)))
        .for("update");
      if (!bill) return { kind: "missing" as const };
      if (scheduleCents(rows) !== toCents(bill.total))
        return {
          kind: "refused" as const,
          message: `The payments must add up to the bill total, ${formatAmount(bill.total)}.`,
        };

      const previous = await tx
        .select({
          label: billScheduleRows.label,
          dueOn: billScheduleRows.dueOn,
          amount: billScheduleRows.amount,
        })
        .from(billScheduleRows)
        .where(eq(billScheduleRows.billId, bill.id))
        .orderBy(asc(billScheduleRows.position));
      if (JSON.stringify(previous) === JSON.stringify(rows)) return { kind: "saved" as const };

      await tx.delete(billScheduleRows).where(eq(billScheduleRows.billId, bill.id));
      await tx
        .insert(billScheduleRows)
        .values(rows.map((row, position) => ({ billId: bill.id, position, ...row })));
      await tx.insert(auditLogs).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        action: previous.length ? "update" : "create",
        entityType: "bill_schedule",
        entityId: bill.id,
        oldValues: previous.length ? { rows: previous } : null,
        newValues: { dealId, rows },
      });
      return { kind: "saved" as const };
    });

    if (outcome.kind === "missing") return notFoundFailure("Bill");
    if (outcome.kind === "refused") return validationFailure(outcome.message);
    revalidatePath(`/billing/${dealId}`);
    return success({ id: dealId });
  } catch (error) {
    logError("Payment schedule save failed", error, { operation: "billing_save_schedule" });
    return databaseFailure("Couldn't save the payment schedule.");
  }
}
