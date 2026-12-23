"use server";

import { and, eq, gt, or } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { auditLogs, commissionLinks, roles } from "@/db/schema";
import { logError } from "@/lib/logger";
import { requirePermission } from "@/lib/permissions/authorization";
import { ActionErrorCode } from "@/lib/errors";
import {
  databaseFailure,
  failureFrom,
  success,
  validationFailure,
  validationFailureFromZod,
  type ActionResult,
} from "@/lib/types/action-result";
import { roleIncentiveSchema } from "../schemas/incentive.schema";

/** Sets or clears a role's incentive on Settings → Commissions. Sales already won keep theirs. */
export async function setRoleIncentive(input: unknown): Promise<ActionResult<{ id: string }>> {
  const context = await requirePermission("settings.commissions");
  const parsed = roleIncentiveSchema.safeParse(input);
  if (!parsed.success) return validationFailureFromZod(parsed.error, "Check the incentive.");
  const { id } = parsed.data;
  const next =
    parsed.data.type === null
      ? { incentiveType: null, incentiveAmount: null, incentiveTarget: null }
      : {
          incentiveType: parsed.data.type,
          incentiveAmount: parsed.data.amount.toFixed(2),
          incentiveTarget: parsed.data.type === "target" ? parsed.data.target : null,
        };
  const [target] = await db
    .select({
      commissionRate: roles.commissionRate,
      incentiveType: roles.incentiveType,
      incentiveAmount: roles.incentiveAmount,
      incentiveTarget: roles.incentiveTarget,
    })
    .from(roles)
    .where(and(eq(roles.id, id), eq(roles.organizationId, context.organizationId)))
    .limit(1);
  if (!target) return failureFrom(ActionErrorCode.NOT_FOUND, "Role not found.");
  // An incentive rides on a commission share; a role that earns none would never be paid it.
  if (next.incentiveType && !(Number(target.commissionRate ?? 0) > 0)) {
    const [link] = await db
      .select({ id: commissionLinks.id })
      .from(commissionLinks)
      .where(
        and(
          eq(commissionLinks.organizationId, context.organizationId),
          or(
            and(eq(commissionLinks.roleId, id), gt(commissionLinks.sellerRate, "0")),
            and(eq(commissionLinks.parentRoleId, id), gt(commissionLinks.parentRate, "0")),
          ),
        ),
      )
      .limit(1);
    if (!link) return validationFailure("Set a commission rate for this role first.");
  }
  const saved = {
    incentiveType: target.incentiveType,
    incentiveAmount: target.incentiveAmount,
    incentiveTarget: target.incentiveTarget,
  };
  if (
    saved.incentiveType === next.incentiveType &&
    saved.incentiveAmount === next.incentiveAmount &&
    saved.incentiveTarget === next.incentiveTarget
  )
    return success({ id });
  try {
    await db.transaction(async (tx) => {
      await tx
        .update(roles)
        .set({ ...next, updatedAt: new Date() })
        .where(and(eq(roles.id, id), eq(roles.organizationId, context.organizationId)));
      await tx.insert(auditLogs).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        action: "update",
        entityType: "role",
        entityId: id,
        oldValues: saved,
        newValues: next,
      });
    });
    revalidatePath("/settings/commissions");
    return success({ id });
  } catch (error) {
    logError("Role incentive change failed", error, { operation: "role_incentive" });
    return databaseFailure("Couldn't save the incentive.");
  }
}
