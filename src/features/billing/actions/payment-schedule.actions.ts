"use server";

import { and, asc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { auditLogs, billItems, billScheduleRows, bills } from "@/db/schema";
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
import { formatAmount, toAmount } from "@/lib/utils/money";
import { lineTotals } from "../lib/bill-lines";
import { scheduleCents } from "../lib/payment-schedule";
import { paymentScheduleSchema } from "../schemas/payment-schedule.schema";

/**
 * Replaces one unit's or parking slot's payment schedule; its rows must add up to what that bill
 * line comes to.
 */
export async function savePaymentSchedule(input: unknown): Promise<ActionResult<{ id: string }>> {
  const context = await requireAuthorizationContext();
  if (!canManageBilling(context))
    return failure(permissionDenied("You don't have permission to manage billing."));
  const parsed = paymentScheduleSchema.safeParse(input);
  if (!parsed.success) return validationFailureFromZod(parsed.error);
  const { dealId, billItemId, miscOnBalance } = parsed.data;
  const rows = parsed.data.rows.map((row) => ({ ...row, amount: toAmount(row.amount) }));

  try {
    if (!(await canAccessResource(context, { type: "deal", id: dealId })))
      return notFoundFailure("Opportunity");
    const outcome = await db.transaction(async (tx) => {
      // Locked so a bill edit can't change the total between the check and the write.
      const [bill] = await tx
        .select({ id: bills.id, reservationDiscount: bills.reservationDiscount })
        .from(bills)
        .where(and(eq(bills.dealId, dealId), eq(bills.organizationId, context.organizationId)))
        .for("update");
      if (!bill) return { kind: "missing" as const };
      const lines = await tx
        .select({
          id: billItems.id,
          unitPrice: billItems.unitPrice,
          vatRate: billItems.vatRate,
          miscellaneousFee: billItems.miscellaneousFee,
          miscOnBalance: billItems.miscOnBalance,
        })
        .from(billItems)
        .where(eq(billItems.billId, bill.id))
        .orderBy(asc(billItems.position));
      const index = lines.findIndex((line) => line.id === billItemId);
      if (index < 0) return { kind: "missing" as const };
      const lineTotal = lineTotals(lines, bill.reservationDiscount)[index].total;
      if (scheduleCents(rows) !== lineTotal)
        return {
          kind: "refused" as const,
          message: `The payments must add up to ${formatAmount(lineTotal / 100)}.`,
        };

      const previous = await tx
        .select({
          label: billScheduleRows.label,
          dueOn: billScheduleRows.dueOn,
          amount: billScheduleRows.amount,
        })
        .from(billScheduleRows)
        .where(eq(billScheduleRows.billItemId, billItemId))
        .orderBy(asc(billScheduleRows.position));
      const placement = lines[index].miscOnBalance;
      if (JSON.stringify(previous) === JSON.stringify(rows) && placement === miscOnBalance)
        return { kind: "saved" as const };

      await tx.update(billItems).set({ miscOnBalance }).where(eq(billItems.id, billItemId));
      await tx.delete(billScheduleRows).where(eq(billScheduleRows.billItemId, billItemId));
      await tx
        .insert(billScheduleRows)
        .values(rows.map((row, position) => ({ billId: bill.id, billItemId, position, ...row })));
      await tx.insert(auditLogs).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        action: previous.length ? "update" : "create",
        entityType: "bill_schedule",
        entityId: bill.id,
        oldValues: previous.length ? { rows: previous, miscOnBalance: placement } : null,
        newValues: { dealId, billItemId, rows, miscOnBalance },
      });
      return { kind: "saved" as const };
    });

    if (outcome.kind === "missing") return notFoundFailure("Bill");
    if (outcome.kind === "refused") return validationFailure(outcome.message);
    revalidatePath(`/billing/${dealId}`);
    revalidatePath(`/billing/${dealId}/computation`);
    revalidatePath(`/deals/${dealId}/cts`);
    return success({ id: dealId });
  } catch (error) {
    logError("Payment schedule save failed", error, { operation: "billing_save_schedule" });
    return databaseFailure("Couldn't save the payment schedule.");
  }
}
