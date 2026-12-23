import "server-only";
import { and, eq, gte, inArray, sql } from "drizzle-orm";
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

type CommissionRow = {
  organizationId: string;
  dealId: string;
  userId: string;
  roleName: string;
  rate: string;
  baseAmount: string;
  amount: string;
  incentive: string;
};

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
  return (await computeDealsCommissions(tx, deal.organizationId, [deal])).get(deal.dealId) ?? [];
}

/**
 * The same for many opportunities of one organization at once: what they all need is read in a
 * few queries, however many there are, then each is worked out in memory.
 */
export async function computeDealsCommissions(
  tx: Pick<DbTransaction, "select">,
  organizationId: string,
  sales: readonly Omit<CommissionDeal, "organizationId">[],
) {
  const result = new Map<string, CommissionRow[]>();
  const sold = sales.filter((sale) => sale.sellerUserId);
  if (!sold.length) return result;
  const ids = sold.map((sale) => sale.dealId);
  const brokerOf = (sale: (typeof sold)[number]) =>
    sale.brokerUserId === sale.sellerUserId ? null : sale.brokerUserId;
  const userIds = [...new Set(sold.flatMap((sale) => [sale.sellerUserId, brokerOf(sale)]))].filter(
    (id): id is string => Boolean(id),
  );

  // The base is the units' listed price in Properties (no parking, House improvement or
  // discount); a deal with any unit unpriced falls back to its billed net price, then its value.
  const listedRows = await tx
    .select({
      dealId: deals.id,
      price: sql<string | null>`sum(coalesce(${units.price}, ${unitTypes.price}))`,
      unpriced: sql<number>`(count(*) filter (where coalesce(${units.price}, ${unitTypes.price}) is null))::int`,
    })
    .from(deals)
    .innerJoin(units, sql`${units.id} = any(${deals.unitIds})`)
    .leftJoin(unitTypes, eq(unitTypes.id, units.unitTypeId))
    .where(inArray(deals.id, ids))
    .groupBy(deals.id);
  const billRows = await tx
    .select({
      dealId: bills.dealId,
      net: sql<string>`${bills.itemsTotal} - ${bills.reservationDiscount}`,
    })
    .from(bills)
    .where(inArray(bills.dealId, ids));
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
      .where(eq(roles.organizationId, organizationId)),
    tx
      .select({
        roleId: commissionLinks.roleId,
        parentRoleId: commissionLinks.parentRoleId,
        sellerRate: commissionLinks.sellerRate,
        parentRate: commissionLinks.parentRate,
      })
      .from(commissionLinks)
      .where(eq(commissionLinks.organizationId, organizationId)),
  ]);
  const listedOf = new Map(listedRows.map((row) => [row.dealId, row]));
  const billOf = new Map(billRows.map((row) => [row.dealId, row.net]));
  const roleOf = new Map(roleRows.map((role) => [role.id, role]));
  const roleRates = new Map(
    roleRows.map((role) => [role.id, role.rate === null ? null : Number(role.rate)]),
  );
  const splitLinks = links.map((link) => ({
    ...link,
    sellerRate: Number(link.sellerRate),
    parentRate: Number(link.parentRate),
  }));
  const rolesOf = (userId: string | null) =>
    held.filter((row) => row.userId === userId).map((row) => row.roleId);

  const split = sold.map((sale) => {
    const listed = listedOf.get(sale.dealId);
    // One unpriced unit would quietly shrink the base, so then the whole sale uses the bill.
    const listedBase = Number(listed?.unpriced ?? 0) > 0 ? 0 : Number(listed?.price ?? 0);
    const base = listedBase || Number(billOf.get(sale.dealId) ?? sale.amount ?? 0);
    const shares =
      base > 0
        ? commissionSplit({
            base,
            sellerRoleIds: rolesOf(sale.sellerUserId),
            brokerRoleIds: rolesOf(brokerOf(sale)),
            roleRates,
            links: splitLinks,
          })
        : [];
    return { sale, base, shares };
  });

  // A target bonus counts the person's earlier wins in the month the sale was won: by win date,
  // then id, so recalculating old sales in any order gives the same answer. Only read when set.
  const targeted = split.some(({ shares }) =>
    shares.some((share) => roleOf.get(share.roleId)?.incentiveType === "target"),
  );
  const wonOnOf = new Map<string, string>();
  let wins: { userId: string; dealId: string; wonOn: string | null }[] = [];
  if (targeted) {
    const own = await tx
      .select({ id: deals.id, wonOn: deals.actualCloseDate })
      .from(deals)
      .where(inArray(deals.id, ids));
    for (const row of own) wonOnOf.set(row.id, row.wonOn ?? manilaToday());
    const earliest = [...wonOnOf.values(), manilaToday()].sort()[0];
    wins = await tx
      .select({
        userId: dealCommissions.userId,
        dealId: dealCommissions.dealId,
        wonOn: deals.actualCloseDate,
      })
      .from(dealCommissions)
      .innerJoin(deals, eq(deals.id, dealCommissions.dealId))
      .where(
        and(
          eq(dealCommissions.organizationId, organizationId),
          inArray(dealCommissions.userId, userIds),
          eq(deals.status, "won"),
          gte(deals.actualCloseDate, `${earliest.slice(0, 7)}-01`),
        ),
      );
  }
  /** Which win of its month this sale is for the person: 1 for the first. */
  const winNumber = (userId: string, dealId: string) => {
    const wonOn = wonOnOf.get(dealId) ?? manilaToday();
    return (
      wins.filter(
        (win) =>
          win.userId === userId &&
          win.dealId !== dealId &&
          win.wonOn !== null &&
          win.wonOn.slice(0, 7) === wonOn.slice(0, 7) &&
          (win.wonOn < wonOn || (win.wonOn === wonOn && win.dealId < dealId)),
      ).length + 1
    );
  };

  for (const { sale, base, shares } of split) {
    result.set(
      sale.dealId,
      shares.map((share) => {
        const role = roleOf.get(share.roleId);
        const userId = share.recipient === "seller" ? sale.sellerUserId! : brokerOf(sale)!;
        const incentive = incentiveFor(
          {
            type: role?.incentiveType ?? null,
            amount: role?.incentiveAmount == null ? null : Number(role.incentiveAmount),
            target: role?.incentiveTarget ?? null,
          },
          base,
          role?.incentiveType === "target" ? winNumber(userId, sale.dealId) : 1,
        );
        return {
          organizationId,
          dealId: sale.dealId,
          userId,
          roleName: role?.name ?? "",
          rate: share.rate.toFixed(2),
          baseAmount: base.toFixed(2),
          amount: (share.amount + incentive).toFixed(2),
          incentive: incentive.toFixed(2),
        };
      }),
    );
  }
  return result;
}
