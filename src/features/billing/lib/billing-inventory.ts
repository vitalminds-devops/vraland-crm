import "server-only";

import { toCents } from "@/lib/utils/money";
import { and, eq, isNull, sql } from "drizzle-orm";
import type { db } from "@/db";
import { acknowledgementReceipts, bills, deals, pipelineStages } from "@/db/schema";
import {
  heldElsewhere,
  heldElsewhereMessage,
  syncDealInventory,
} from "@/features/deals/lib/deal-inventory";
import { billPaid, billTotal, dealReservationReceived } from "./deal-payment";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export async function lockDealForInventory(
  tx: Transaction,
  organizationId: string,
  dealId: string,
) {
  const [deal] = await tx
    .select({
      id: deals.id,
      brokerUserId: deals.brokerUserId,
      propertyId: deals.propertyId,
      unitIds: deals.unitIds,
      parkingSlotIds: deals.parkingSlotIds,
      isWonStage: pipelineStages.isWonStage,
      isLostStage: pipelineStages.isLostStage,
      isCancelledStage: pipelineStages.isCancelledStage,
      position: pipelineStages.position,
      slug: pipelineStages.slug,
    })
    .from(deals)
    .innerJoin(pipelineStages, eq(deals.stageId, pipelineStages.id))
    .where(
      and(eq(deals.id, dealId), eq(deals.organizationId, organizationId), isNull(deals.deletedAt)),
    )
    .for("update", { of: deals });
  return deal;
}

/**
 * The refusal when another opportunity already holds one of this deal's units or parking slots:
 * the first to pay takes the inventory, and the others can't be billed for it. Null when free.
 */
export async function inventoryHeldElsewhere(
  tx: Transaction,
  deal: NonNullable<Awaited<ReturnType<typeof lockDealForInventory>>>,
): Promise<string | null> {
  const taken = await heldElsewhere(tx, {
    id: deal.id,
    unitIds: deal.unitIds,
    parkingSlotIds: deal.parkingSlotIds,
  });
  return taken.length ? `${heldElsewhereMessage(taken)} Pick again.` : null;
}

export async function readDealPayments(tx: Transaction, dealId: string) {
  const [bill] = await tx
    .select({
      total: billTotal,
      paid: billPaid(),
    })
    .from(bills)
    .where(eq(bills.dealId, dealId));
  return {
    total: Number(bill?.total ?? 0),
    paid: Number(bill?.paid ?? 0),
  };
}

/**
 * Whether the opportunity has any reservation (or full) payment. Any amount holds the units: a
 * fee raised after paying (a unit or slot added) must not put the paid-for unit back on sale.
 */
/**
 * Whether the deal a query reads has a reservation AR waiting to be recorded. The deal is named in
 * full ("deals"."id"): a select on deals alone writes its columns bare, and a bare "id" here
 * would mean the AR's own id, so no AR would ever count.
 */
export const reservationArWaiting = sql<boolean>`exists (select 1 from ${acknowledgementReceipts}
  where ${acknowledgementReceipts.dealId} = "deals"."id"
    and ${acknowledgementReceipts.classification} = 'reservation'
    and ${acknowledgementReceipts.paymentId} is null
    and ${acknowledgementReceipts.voidedAt} is null)`;

/**
 * Whether reservation money was taken for the deal, which keeps its units held: a recorded
 * reservation payment, or an AR for one that becomes a payment once the deal is billed.
 */
export async function readReservationReceived(tx: Transaction, dealId: string): Promise<boolean> {
  const [row] = await tx
    .select({
      paid: dealReservationReceived,
      receipt: reservationArWaiting,
    })
    .from(deals)
    .where(eq(deals.id, dealId));
  return row?.paid === true || row?.receipt === true;
}

/** Whether the deal has an AR for its reservation that isn't a recorded payment yet. */
export async function receiptWaiting(tx: Transaction, dealId: string): Promise<boolean> {
  const [row] = await tx
    .select({ id: acknowledgementReceipts.id })
    .from(acknowledgementReceipts)
    .where(
      and(
        eq(acknowledgementReceipts.dealId, dealId),
        eq(acknowledgementReceipts.classification, "reservation"),
        isNull(acknowledgementReceipts.paymentId),
        isNull(acknowledgementReceipts.voidedAt),
      ),
    )
    .limit(1);
  return Boolean(row);
}

export function isFullyPaid(payment: { total: number; paid: number }): boolean {
  return payment.paid > 0 && payment.total > 0 && toCents(payment.paid) >= toCents(payment.total);
}

export function inventoryStatusForDeal(
  stage: {
    slug: string;
    isWonStage: boolean;
    isLostStage: boolean;
    isCancelledStage: boolean;
  },
  payment: { total: number; paid: number },
  /** A reservation payment holds the units even before the stage moves (say, awaiting approval). */
  reservationPaid = false,
): "available" | "deposit_paid" | "sold" {
  if (stage.isLostStage || stage.isCancelledStage) return "available";
  if (stage.isWonStage) return "sold";
  if (stage.slug !== "reservation") return reservationPaid ? "deposit_paid" : "available";
  return isFullyPaid(payment) ? "sold" : "deposit_paid";
}

export async function syncBillingInventory(
  tx: Transaction,
  context: { organizationId: string; userId: string },
  deal: NonNullable<Awaited<ReturnType<typeof lockDealForInventory>>>,
) {
  return syncDealInventory(tx, {
    organizationId: context.organizationId,
    actorUserId: context.userId,
    dealId: deal.id,
    propertyId: deal.propertyId,
    unitIds: deal.unitIds,
    parkingSlotIds: deal.parkingSlotIds,
    status: inventoryStatusForDeal(
      deal,
      await readDealPayments(tx, deal.id),
      await readReservationReceived(tx, deal.id),
    ),
  });
}
