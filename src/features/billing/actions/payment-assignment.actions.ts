"use server";

import { and, asc, eq, isNull, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { auditLogs, billItems, bills, payments } from "@/db/schema";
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
import { formatAmount, toCents } from "@/lib/utils/money";
import { lineTotals } from "../lib/bill-lines";
import { assignPaymentSchema } from "../schemas/billing.schema";

/** Puts a payment on the unit or parking slot it paid for, within what that line still owes. */
export async function assignPayment(input: unknown): Promise<ActionResult<{ id: string }>> {
  const context = await requireAuthorizationContext();
  if (!canManageBilling(context))
    return failure(permissionDenied("You don't have permission to manage billing."));
  const parsed = assignPaymentSchema.safeParse(input);
  if (!parsed.success) return validationFailureFromZod(parsed.error);
  const { paymentId, billItemId } = parsed.data;

  try {
    const outcome = await db.transaction(async (tx) => {
      const [payment] = await tx
        .select({
          id: payments.id,
          billId: payments.billId,
          billItemId: payments.billItemId,
          amount: payments.amount,
          dealId: bills.dealId,
          reservationDiscount: bills.reservationDiscount,
        })
        .from(payments)
        .innerJoin(bills, eq(bills.id, payments.billId))
        .where(
          and(
            eq(payments.id, paymentId),
            eq(payments.organizationId, context.organizationId),
            isNull(payments.deletedAt),
          ),
        );
      if (!payment || !(await canAccessResource(context, { type: "deal", id: payment.dealId })))
        return { kind: "missing" as const };
      // Locked so another payment can't take the same balance meanwhile.
      await tx
        .select({ id: bills.id })
        .from(bills)
        .where(eq(bills.id, payment.billId))
        .for("update");
      // Read again under the bill's lock (Remove payment takes it too): a payment removed
      // meanwhile is not moved.
      const [still] = await tx
        .select({ id: payments.id })
        .from(payments)
        .where(and(eq(payments.id, payment.id), isNull(payments.deletedAt)))
        .for("update");
      if (!still) return { kind: "missing" as const };
      const lines = await tx
        .select({
          id: billItems.id,
          unitPrice: billItems.unitPrice,
          vatRate: billItems.vatRate,
          miscellaneousFee: billItems.miscellaneousFee,
        })
        .from(billItems)
        .where(eq(billItems.billId, payment.billId))
        .orderBy(asc(billItems.position));
      const index = lines.findIndex((line) => line.id === billItemId);
      if (index < 0) return { kind: "missing" as const };
      if (payment.billItemId === billItemId)
        return { kind: "saved" as const, dealId: payment.dealId };
      const [{ paid }] = await tx
        .select({ paid: sql<string>`coalesce(sum(${payments.amount}), 0)` })
        .from(payments)
        .where(
          and(
            eq(payments.billItemId, billItemId),
            ne(payments.id, payment.id),
            isNull(payments.deletedAt),
          ),
        );
      const left = lineTotals(lines, payment.reservationDiscount)[index].total - toCents(paid);
      if (toCents(payment.amount) > left)
        return {
          kind: "refused" as const,
          message: `That unit has only ${formatAmount(Math.max(0, left) / 100)} left to pay.`,
        };

      await tx.update(payments).set({ billItemId }).where(eq(payments.id, payment.id));
      await tx.insert(auditLogs).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        action: "update",
        entityType: "payment",
        entityId: payment.id,
        oldValues: { billItemId: payment.billItemId },
        newValues: { billItemId },
      });
      return { kind: "saved" as const, dealId: payment.dealId };
    });

    if (outcome.kind === "missing") return notFoundFailure("Payment");
    if (outcome.kind === "refused") return validationFailure(outcome.message);
    revalidatePath(`/billing/${outcome.dealId}`);
    // Its AR names the unit it paid for.
    revalidatePath("/paperwork");
    return success({ id: paymentId });
  } catch (error) {
    logError("Payment assignment failed", error, { operation: "billing_assign_payment" });
    return databaseFailure("Couldn't assign the payment.");
  }
}
