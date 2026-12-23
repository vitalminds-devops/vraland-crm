import "server-only";

import { and, asc, eq, gte, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { dealCommissions, deals, users } from "@/db/schema";
import { computeDealCommissions } from "@/features/deals/lib/record-commissions";
import { requirePermission } from "@/lib/permissions/authorization";
import { hasOrganizationWideAccess } from "@/lib/permissions/policy";
import { dealScopeCondition } from "@/lib/permissions/scope";
import { commissionRelease, sharesChanged } from "../lib/commission-release";
import { buyerProgress } from "./commission-report.queries";

// shortcut: previews up to 500 won sales, each worked out on its own; narrow the dates for more.
export const RECALCULATION_PREVIEW_LIMIT = 500;
const AT_ONCE = 8;

export type RecalculationFilters = {
  from: string;
  to: string;
  /** Sales where this person is the agent or the broker. */
  agent?: string;
  development?: string;
};

type Share = {
  userId: string;
  name: string;
  roleName: string;
  rate: number;
  base: number;
  amount: number;
  incentive: number;
};

/**
 * Every won sale in the dates with its commission now and what today's Settings → Commissions rules
 * would make it, worked out exactly as Recalculate saves it. Nothing is saved.
 */
export async function previewCommissionRecalculation(filters: RecalculationFilters) {
  const context = await requirePermission("settings.commissions");
  const won = await db
    .select({
      id: deals.id,
      dealCode: deals.dealCode,
      title: deals.title,
      wonOn: deals.actualCloseDate,
      amount: deals.amount,
      agentUserId: deals.agentUserId,
      brokerUserId: deals.brokerUserId,
    })
    .from(deals)
    .where(
      and(
        eq(deals.organizationId, context.organizationId),
        eq(deals.status, "won"),
        isNull(deals.deletedAt),
        gte(deals.actualCloseDate, filters.from),
        lte(deals.actualCloseDate, filters.to),
        hasOrganizationWideAccess(context) ? undefined : dealScopeCondition(context),
        filters.agent
          ? or(eq(deals.agentUserId, filters.agent), eq(deals.brokerUserId, filters.agent))
          : undefined,
        filters.development
          ? sql`(${deals.developmentId} = ${filters.development} or exists (select 1 from properties p where p.id = ${deals.propertyId} and p.development_id = ${filters.development}))`
          : undefined,
      ),
    )
    .orderBy(asc(deals.actualCloseDate), asc(deals.dealCode))
    .limit(RECALCULATION_PREVIEW_LIMIT + 1);
  const shown = won.slice(0, RECALCULATION_PREVIEW_LIMIT);
  const ids = shown.map((deal) => deal.id);

  const [saved, progress, proposed] = await Promise.all([
    ids.length
      ? db
          .select({
            dealId: dealCommissions.dealId,
            userId: dealCommissions.userId,
            name: sql<string>`concat_ws(' ', ${users.firstName}, ${users.lastName})`,
            roleName: dealCommissions.roleName,
            rate: dealCommissions.rate,
            base: dealCommissions.baseAmount,
            amount: dealCommissions.amount,
            incentive: dealCommissions.incentive,
          })
          .from(dealCommissions)
          .innerJoin(users, eq(users.id, dealCommissions.userId))
          .where(inArray(dealCommissions.dealId, ids))
      : [],
    buyerProgress(context.organizationId, ids),
    computeInBatches(context.organizationId, shown),
  ]);
  const proposedUserIds = [...new Set(proposed.flat().map((row) => row.userId))];
  const nameRows = proposedUserIds.length
    ? await db
        .select({
          id: users.id,
          name: sql<string>`concat_ws(' ', ${users.firstName}, ${users.lastName})`,
        })
        .from(users)
        .where(inArray(users.id, proposedUserIds))
    : [];
  const nameOf = new Map(nameRows.map((row) => [row.id, row.name]));

  const sales = shown.map((deal, index) => {
    const now: Share[] = saved
      .filter((row) => row.dealId === deal.id)
      .map((row) => ({
        userId: row.userId,
        name: row.name,
        roleName: row.roleName,
        rate: Number(row.rate),
        base: Number(row.base),
        amount: Number(row.amount),
        incentive: Number(row.incentive),
      }));
    const next: Share[] = proposed[index].map((row) => ({
      userId: row.userId,
      name: nameOf.get(row.userId) ?? "",
      roleName: row.roleName,
      rate: Number(row.rate),
      base: Number(row.baseAmount),
      amount: Number(row.amount),
      incentive: Number(row.incentive),
    }));
    const total = (shares: Share[]) => shares.reduce((sum, share) => sum + share.amount, 0);
    const buyer = progress.get(deal.id) ?? { monthsPaid: 0, fullyPaid: false };
    // Commission already paid out on the saved shares (the incentive is paid when won).
    const released = now.reduce(
      (sum, share) =>
        sum +
        commissionRelease({
          commission: share.amount - share.incentive,
          incentive: share.incentive,
          ...buyer,
        }).released,
      0,
    );
    const changed = sharesChanged(now, next);
    return {
      dealId: deal.id,
      dealCode: deal.dealCode,
      title: deal.title,
      wonOn: deal.wonOn,
      now,
      next,
      nowTotal: total(now),
      nextTotal: total(next),
      changed,
      released,
    };
  });
  return { sales, more: won.length > RECALCULATION_PREVIEW_LIMIT };
}

/** Each sale's commission by today's rules, a few sales at a time so the pool isn't flooded. */
async function computeInBatches(
  organizationId: string,
  sales: readonly {
    id: string;
    amount: string | null;
    agentUserId: string | null;
    brokerUserId: string | null;
  }[],
) {
  const results: Awaited<ReturnType<typeof computeDealCommissions>>[] = [];
  for (let at = 0; at < sales.length; at += AT_ONCE) {
    results.push(
      ...(await Promise.all(
        sales.slice(at, at + AT_ONCE).map((deal) =>
          computeDealCommissions(db, {
            organizationId,
            dealId: deal.id,
            amount: deal.amount,
            sellerUserId: deal.agentUserId,
            brokerUserId: deal.brokerUserId,
          }),
        ),
      )),
    );
  }
  return results;
}

export type RecalculationPreview = Awaited<ReturnType<typeof previewCommissionRecalculation>>;
