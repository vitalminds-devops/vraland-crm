"use server";

import { and, asc, eq, gte, inArray, isNull, lte } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { auditLogs, deals } from "@/db/schema";
import { hasOrganizationWideAccess } from "@/lib/permissions/policy";
import { dealScopeCondition } from "@/lib/permissions/scope";
import { logError } from "@/lib/logger";
import { canAccessResource, requirePermission } from "@/lib/permissions/authorization";
import {
  databaseFailure,
  notFoundFailure,
  success,
  validationFailure,
  validationFailureFromZod,
  type ActionResult,
} from "@/lib/types/action-result";
import { recalculateDealCommission } from "../lib/recalculate-commission";
import {
  commissionBulkRecalculationSchema,
  commissionRecalculationSchema,
} from "../schemas/deal.schema";

/**
 * Replaces a won opportunity's commission with what today's Settings → Commissions rules pay its
 * current agent and broker. For setting right a commission recorded under older rules or roles.
 */
export async function recalculateCommission(
  input: unknown,
): Promise<ActionResult<{ id: string; message: string }>> {
  const context = await requirePermission("settings.commissions");
  const parsed = commissionRecalculationSchema.safeParse(input);
  if (!parsed.success) return validationFailureFromZod(parsed.error);
  const { dealId } = parsed.data;
  if (!(await canAccessResource(context, { type: "deal", id: dealId })))
    return notFoundFailure("Opportunity");

  try {
    const outcome = await db.transaction((tx) => recalculateDealCommission(tx, context, dealId));
    if (outcome.kind === "missing") return notFoundFailure("Opportunity");
    if (outcome.kind === "refused") return validationFailure(outcome.message);
    revalidatePath(`/deals/${dealId}`);
    revalidatePath("/dashboard");
    return success({
      id: dealId,
      message: outcome.paid
        ? "Commission recalculated."
        : "Commission recalculated. No commission rule applies.",
    });
  } catch (error) {
    logError("Commission recalculation failed", error, {
      operation: "deal_commission_recalculate",
    });
    return databaseFailure("Couldn't recalculate the commission.");
  }
}

/**
 * Redoes the commission of the sales picked on the Recalculate page by today's Settings →
 * Commissions rules, one sale at a time so one failure doesn't undo the rest. Only won sales won in
 * the given dates are touched; the run is logged with its reason and each sale's before and after.
 */
export async function recalculateCommissions(
  input: unknown,
): Promise<ActionResult<{ id: string; message: string }>> {
  const context = await requirePermission("settings.commissions");
  const parsed = commissionBulkRecalculationSchema.safeParse(input);
  if (!parsed.success) return validationFailureFromZod(parsed.error);
  const { from, to, dealIds, reason } = parsed.data;
  // Never trust the picked ids: each must be a won sale in the dates and in this person's scope.
  const allowed = await db
    .select({ id: deals.id, dealCode: deals.dealCode })
    .from(deals)
    .where(
      and(
        eq(deals.organizationId, context.organizationId),
        inArray(deals.id, dealIds),
        eq(deals.status, "won"),
        isNull(deals.deletedAt),
        gte(deals.actualCloseDate, from),
        lte(deals.actualCloseDate, to),
        hasOrganizationWideAccess(context) ? undefined : dealScopeCondition(context),
      ),
    )
    // Win date order, the order target bonuses are counted in, so the run gives one answer.
    .orderBy(asc(deals.actualCloseDate), asc(deals.id));
  const changes: { dealId: string; dealCode: string; before: number; after: number }[] = [];
  let failed = 0;
  for (const { id, dealCode } of allowed) {
    try {
      const outcome = await db.transaction((tx) => recalculateDealCommission(tx, context, id));
      if (outcome.kind === "done")
        changes.push({ dealId: id, dealCode, before: outcome.before, after: outcome.after });
    } catch (error) {
      failed += 1;
      logError("Commission recalculation failed", error, {
        operation: "deal_commission_recalculate_bulk",
        dealId: id,
      });
    }
  }
  if (changes.length) {
    // One entry for the run, so Reports → Commissions shows who recalculated what, and why.
    try {
      await db.insert(auditLogs).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        action: "update",
        entityType: "commission_recalculation",
        newValues: {
          from,
          to,
          reason,
          sales: changes.length,
          change: changes.reduce((sum, row) => sum + row.after - row.before, 0),
          deals: changes,
        },
      });
    } catch (error) {
      logError("Commission recalculation log failed", error, {
        operation: "deal_commission_recalculate_bulk",
      });
    }
  }
  revalidatePath("/reports/commissions");
  revalidatePath("/dashboard");
  const count = (n: number) => `${n} ${n === 1 ? "sale" : "sales"}`;
  // A real failure is an error; sales no longer in the dates or not won are only skipped, and
  // what was saved stays saved, so the message says so rather than asking for a rerun.
  if (failed)
    return databaseFailure(
      `Recalculated ${count(changes.length)}; ${count(failed)} failed. Try those again.`,
    );
  const skipped = dealIds.length - changes.length;
  return success({
    id: `${from}..${to}`,
    message: `Recalculated ${count(changes.length)}.${skipped ? ` Skipped ${skipped} no longer won in these dates.` : ""}`,
  });
}
