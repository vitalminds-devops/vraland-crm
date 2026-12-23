import "server-only";
import { and, eq, gte, inArray, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  bills,
  commissionLinks,
  dealCommissions,
  deals,
  roles,
  unitTypes,
  units,
  userRoles,
} from "@/db/schema";
import { manilaToday } from "@/lib/utils/manila-time";
import { commissionSplit } from "./commission-split";
import { incentiveFor } from "./incentive";

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

type CommissionDeal = {
  organizationId: string;
  dealId: string;
  amount: string | null;
  sellerUserId: string | null;
  brokerUserId: string | null;
};

/**
 * Saves who earns what on a just-won opportunity, at today's Settings → Commissions rates, and sets
 * the expected commission to their total.
 */
export async function recordDealCommissions(tx: DbTransaction, deal: CommissionDeal) {
  // One sale at a time per person, so two wins at once can't both count the same earlier wins
  // (and both earn, or both miss, a sales-target bonus). Held until the transaction ends.
  for (const userId of [...new Set([deal.sellerUserId, deal.brokerUserId].filter(Boolean))].sort())
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`commission:${userId}`}))`);
  await tx.delete(dealCommissions).where(eq(dealCommissions.dealId, deal.dealId));
  const rows = await computeDealCommissions(tx, deal);
  if (!rows.length) return;
  await tx.insert(dealCommissions).values(rows);
  await tx
    .update(deals)
    .set({
      expectedCommission: rows.reduce((sum, row) => sum + Number(row.amount), 0).toFixed(2),
    })
    .where(and(eq(deals.id, deal.dealId), eq(deals.organizationId, deal.organizationId)));
}

/**
 * Who would earn what on a won opportunity at today's Settings → Commissions rates, without saving
 * it: the preview of Recalculate and what Won records. Each share adds its role's incentive. The
 * base is the units' listed price, else the billed net selling price, else the deal value.
 */
export async function computeDealCommissions(
  tx: Pick<DbTransaction, "select">,
  deal: CommissionDeal,
) {
  if (!deal.sellerUserId) return [];
  const brokerUserId = deal.brokerUserId === deal.sellerUserId ? null : deal.brokerUserId;

  // The base is the units' listed price in Properties (no parking, House improvement or
  // discount); a deal with any unit unpriced falls back to its billed net price, then its value.
  const [listed] = await tx
    .select({
      price: sql<string | null>`sum(coalesce(${units.price}, ${unitTypes.price}))`,
      unpriced: sql<number>`(count(*) filter (where coalesce(${units.price}, ${unitTypes.price}) is null))::int`,
    })
    .from(deals)
    .innerJoin(units, sql`${units.id} = any(${deals.unitIds})`)
    .leftJoin(unitTypes, eq(unitTypes.id, units.unitTypeId))
    .where(eq(deals.id, deal.dealId));
  const [bill] = await tx
    .select({ net: sql<string>`${bills.itemsTotal} - ${bills.reservationDiscount}` })
    .from(bills)
    .where(eq(bills.dealId, deal.dealId));
  // One unpriced unit would quietly shrink the base, so then the whole sale uses the bill.
  const listedBase = Number(listed?.unpriced ?? 0) > 0 ? 0 : Number(listed?.price ?? 0);
  const base = listedBase || Number(bill?.net ?? deal.amount ?? 0);
  if (!(base > 0)) return [];

  const userIds = brokerUserId ? [deal.sellerUserId, brokerUserId] : [deal.sellerUserId];
  const [held, roleRows, links] = await Promise.all([
    tx
      .select({ userId: userRoles.userId, roleId: userRoles.roleId })
      .from(userRoles)
      .where(inArray(userRoles.userId, userIds)),
    tx
      .select({
        id: roles.id,
        name: roles.name,
        rate: roles.commissionRate,
        incentiveType: roles.incentiveType,
        incentiveAmount: roles.incentiveAmount,
        incentiveTarget: roles.incentiveTarget,
      })
      .from(roles)
      .where(eq(roles.organizationId, deal.organizationId)),
    tx
      .select({
        roleId: commissionLinks.roleId,
        parentRoleId: commissionLinks.parentRoleId,
        sellerRate: commissionLinks.sellerRate,
        parentRate: commissionLinks.parentRate,
      })
      .from(commissionLinks)
      .where(eq(commissionLinks.organizationId, deal.organizationId)),
  ]);
  const rolesOf = (userId: string | null) =>
    held.filter((row) => row.userId === userId).map((row) => row.roleId);
  const shares = commissionSplit({
    base,
    sellerRoleIds: rolesOf(deal.sellerUserId),
    brokerRoleIds: rolesOf(brokerUserId),
    roleRates: new Map(
      roleRows.map((role) => [role.id, role.rate === null ? null : Number(role.rate)]),
    ),
    links: links.map((link) => ({
      ...link,
      sellerRate: Number(link.sellerRate),
      parentRate: Number(link.parentRate),
    })),
  });
  if (!shares.length) return [];

  const roleOf = new Map(roleRows.map((role) => [role.id, role]));
  const userOf = (share: (typeof shares)[number]) =>
    share.recipient === "seller" ? deal.sellerUserId! : brokerUserId!;
  // A target bonus counts the user's earlier wins in the month this sale was won: by win date, then
  // id, so recalculating old sales in any order gives the same answer. Only read when one is set.
  const priorWins = new Map<string, number>();
  if (shares.some((share) => roleOf.get(share.roleId)?.incentiveType === "target")) {
    const [own] = await tx
      .select({ wonOn: deals.actualCloseDate })
      .from(deals)
      .where(eq(deals.id, deal.dealId));
    const wonOn = own?.wonOn ?? manilaToday();
    const counts = await tx
      .select({ userId: dealCommissions.userId, wins: sql<number>`count(*)::int` })
      .from(dealCommissions)
      .innerJoin(deals, eq(deals.id, dealCommissions.dealId))
      .where(
        and(
          eq(dealCommissions.organizationId, deal.organizationId),
          inArray(dealCommissions.userId, userIds),
          eq(deals.status, "won"),
          gte(deals.actualCloseDate, `${wonOn.slice(0, 7)}-01`),
          or(
            lt(deals.actualCloseDate, wonOn),
            and(eq(deals.actualCloseDate, wonOn), lt(deals.id, deal.dealId)),
          ),
        ),
      )
      .groupBy(dealCommissions.userId);
    for (const row of counts) priorWins.set(row.userId, Number(row.wins));
  }
  const rows = shares.map((share) => {
    const role = roleOf.get(share.roleId);
    const userId = userOf(share);
    const incentive = incentiveFor(
      {
        type: role?.incentiveType ?? null,
        amount: role?.incentiveAmount == null ? null : Number(role.incentiveAmount),
        target: role?.incentiveTarget ?? null,
      },
      base,
      (priorWins.get(userId) ?? 0) + 1,
    );
    return {
      organizationId: deal.organizationId,
      dealId: deal.dealId,
      userId,
      roleName: role?.name ?? "",
      rate: share.rate.toFixed(2),
      baseAmount: base.toFixed(2),
      amount: (share.amount + incentive).toFixed(2),
      incentive: incentive.toFixed(2),
    };
  });
  return rows;
}
