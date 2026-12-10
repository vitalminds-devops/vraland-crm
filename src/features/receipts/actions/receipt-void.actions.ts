"use server";

import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { db } from "@/db";
import { acknowledgementReceipts, auditLogs } from "@/db/schema";
import {
  lockDealForInventory,
  syncBillingInventory,
} from "@/features/billing/lib/billing-inventory";
import { permissionDenied } from "@/lib/errors";
import { logError } from "@/lib/logger";
import { canAccessResource, requirePermission } from "@/lib/permissions/authorization";
import { canManageBilling } from "@/lib/permissions/policy";
import {
  databaseFailure,
  failure,
  notFoundFailure,
  success,
  validationFailure,
  type ActionResult,
} from "@/lib/types/action-result";

/**
 * Voids an AR still waiting to be recorded (say, the buyer backed out, or it was made wrong): it
 * stops holding units and blocking its deal. A recorded AR's payment is voided on the bill first.
 */
export async function voidReceipt(id: unknown): Promise<ActionResult> {
  const context = await requirePermission("billing.manage");
  if (!canManageBilling(context))
    return failure(permissionDenied("You don't have permission to manage billing."));
  const parsed = z.uuid().safeParse(id);
  if (!parsed.success) return notFoundFailure("AR");

  try {
    const outcome = await db.transaction(async (tx) => {
      const [found] = await tx
        .select({
          dealId: acknowledgementReceipts.dealId,
          contactId: acknowledgementReceipts.contactId,
        })
        .from(acknowledgementReceipts)
        .where(
          and(
            eq(acknowledgementReceipts.id, parsed.data),
            eq(acknowledgementReceipts.organizationId, context.organizationId),
          ),
        );
      if (!found || !(await canAccessResource(context, { type: "contact", id: found.contactId })))
        return null;
      // The deal first, as Record payment locks it, then the AR.
      const deal = found.dealId
        ? await lockDealForInventory(tx, context.organizationId, found.dealId)
        : undefined;
      const [receipt] = await tx
        .select({ paymentId: acknowledgementReceipts.paymentId })
        .from(acknowledgementReceipts)
        .where(
          and(
            eq(acknowledgementReceipts.id, parsed.data),
            isNull(acknowledgementReceipts.voidedAt),
          ),
        )
        .for("update");
      if (!receipt) return { refused: "This AR is already voided." };
      if (receipt.paymentId)
        return {
          refused: "This AR is recorded as a payment. Remove the payment on the bill first.",
        };
      await tx
        .update(acknowledgementReceipts)
        .set({ voidedAt: new Date() })
        .where(eq(acknowledgementReceipts.id, parsed.data));
      await tx.insert(auditLogs).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        action: "update",
        entityType: "acknowledgement_receipt",
        entityId: parsed.data,
        newValues: { voided: true },
      });
      // Units it alone held go back on sale.
      const propertyIds = deal ? await syncBillingInventory(tx, context, deal) : [];
      return { dealId: found.dealId, contactId: found.contactId, propertyIds };
    });
    if (!outcome) return notFoundFailure("AR");
    if ("refused" in outcome) return validationFailure(outcome.refused ?? "");
    revalidatePath("/paperwork");
    revalidatePath(`/contacts/${outcome.contactId}`);
    revalidatePath("/pipeline");
    if (outcome.dealId) {
      revalidatePath(`/billing/${outcome.dealId}`);
      revalidatePath(`/deals/${outcome.dealId}`);
    }
    for (const propertyId of outcome.propertyIds) revalidatePath(`/properties/${propertyId}`);
    return success();
  } catch (error) {
    logError("AR void failed", error, { operation: "receipt_void", receiptId: parsed.data });
    return databaseFailure("Couldn't void the AR.");
  }
}
