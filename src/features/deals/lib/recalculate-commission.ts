import "server-only";
import { and, eq } from "drizzle-orm";
import type { db } from "@/db";
import { activities, auditLogs, dealCommissions, deals } from "@/db/schema";
import { recordDealCommissions } from "./record-commissions";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

const commissionRows = (tx: Tx, dealId: string) =>
  tx
    .select({
      userId: dealCommissions.userId,
      roleName: dealCommissions.roleName,
      rate: dealCommissions.rate,
      amount: dealCommissions.amount,
    })
    .from(dealCommissions)
    .where(eq(dealCommissions.dealId, dealId));

/**
 * Replaces one won opportunity's commission with what today's Settings → Commissions rules pay its
 * current agent and broker, and logs the change. The caller checks access and opens the transaction.
 */
export async function recalculateDealCommission(
  tx: Tx,
  context: { organizationId: string; userId: string },
  dealId: string,
) {
  const [deal] = await tx
    .select({
      title: deals.title,
      status: deals.status,
      amount: deals.amount,
      agentUserId: deals.agentUserId,
      brokerUserId: deals.brokerUserId,
      expectedCommission: deals.expectedCommission,
    })
    .from(deals)
    .where(and(eq(deals.id, dealId), eq(deals.organizationId, context.organizationId)))
    .limit(1)
    .for("update");
  if (!deal) return { kind: "missing" as const };
  if (deal.status !== "won")
    return { kind: "refused" as const, message: "Only a won opportunity has a commission." };
  const before = await commissionRows(tx, dealId);
  await recordDealCommissions(tx, {
    organizationId: context.organizationId,
    dealId,
    amount: deal.amount,
    sellerUserId: deal.agentUserId,
    brokerUserId: deal.brokerUserId,
  });
  const after = await commissionRows(tx, dealId);
  // With no rule paying anyone the rows are gone; the expected commission says so too.
  if (!after.length)
    await tx.update(deals).set({ expectedCommission: "0.00" }).where(eq(deals.id, dealId));
  const total = after.reduce((sum, row) => sum + Number(row.amount), 0).toFixed(2);
  await tx.insert(auditLogs).values({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    action: "update",
    entityType: "deal",
    entityId: dealId,
    oldValues: { commissions: before, expectedCommission: deal.expectedCommission },
    newValues: { commissions: after, expectedCommission: total },
  });
  await tx.insert(activities).values({
    organizationId: context.organizationId,
    actorUserId: context.userId,
    activityType: "deal.commission_recalculated",
    summary: `${deal.title}'s commission was recalculated.`,
    dealId,
  });
  return {
    kind: "done" as const,
    paid: after.length > 0,
    title: deal.title,
    before: before.reduce((sum, row) => sum + Number(row.amount), 0),
    after: Number(total),
  };
}
