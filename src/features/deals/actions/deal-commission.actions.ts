"use server";

import { and, asc, eq, gte, isNull, lte } from "drizzle-orm";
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

// shortcut: up to 2,000 won opportunities per run; narrow the dates if a range ever holds more.
const BULK_LIMIT = 2_000;

/**
 * Redoes the commission of every won opportunity won between two dates by today's Settings →
 * Commissions rules, one opportunity at a time so one failure doesn't undo the rest.
 */
export async function recalculateCommissions(
  input: unknown,
): Promise<ActionResult<{ id: string; message: string }>> {
  const context = await requirePermission("settings.commissions");
  const parsed = commissionBulkRecalculationSchema.safeParse(input);
  if (!parsed.success) return validationFailureFromZod(parsed.error);
  const { from, to } = parsed.data;
  const won = await db
    .select({ id: deals.id })
    .from(deals)
    .where(
      and(
        eq(deals.organizationId, context.organizationId),
        eq(deals.status, "won"),
        isNull(deals.deletedAt),
        gte(deals.actualCloseDate, from),
        lte(deals.actualCloseDate, to),
        hasOrganizationWideAccess(context) ? undefined : dealScopeCondition(context),
      ),
    )
    .orderBy(asc(deals.actualCloseDate))
    .limit(BULK_LIMIT);
  let done = 0;
  for (const { id } of won) {
    try {
      await db.transaction((tx) => recalculateDealCommission(tx, context, id));
      done += 1;
    } catch (error) {
      logError("Commission recalculation failed", error, {
        operation: "deal_commission_recalculate_bulk",
        dealId: id,
      });
    }
  }
  // One entry for the run, so Reports → Commissions shows who recalculated which dates.
  try {
    await db.insert(auditLogs).values({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "update",
      entityType: "commission_recalculation",
      newValues: { from, to, sales: won.length, recalculated: done },
    });
  } catch (error) {
    logError("Commission recalculation log failed", error, {
      operation: "deal_commission_recalculate_bulk",
    });
  }
  revalidatePath("/reports/commissions");
  revalidatePath("/dashboard");
  if (done < won.length)
    return databaseFailure(`Recalculated ${done} of ${won.length}. Try again for the rest.`);
  return success({
    id: `${from}..${to}`,
    message: won.length
      ? `Recalculated ${won.length} ${won.length === 1 ? "sale" : "sales"}.`
      : "No sales won in those dates.",
  });
}
