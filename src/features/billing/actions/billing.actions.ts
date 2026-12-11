"use server";

import { formatAmount, formatMoney, toAmount, toCents } from "@/lib/utils/money";
import { createHash, randomUUID } from "node:crypto";
import { and, asc, eq, inArray, isNull, notInArray, or, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import {
  acknowledgementReceipts,
  auditLogs,
  billItems,
  billScheduleRows,
  bills,
  dealStageChangeRequests,
  deals,
  documents,
  payments,
  pipelineStages,
} from "@/db/schema";
import { documentFileError, requirementFileTypes } from "@/lib/storage/document-validation";
import { getDocumentStorage } from "@/lib/storage/document-storage";
import { conflict, permissionDenied } from "@/lib/errors";
import { InventoryUnavailable } from "@/features/deals/lib/deal-inventory";
import { missingPaymentOf } from "@/features/deals/lib/stage-transitions";
import {
  inventoryHeldElsewhere,
  lockDealForInventory,
  receiptWaiting,
  syncBillingInventory,
} from "../lib/billing-inventory";
import {
  billPaid,
  billTotal,
  dealFirstMonthPaid,
  dealMonthlyAmortization,
  dealReservationFee,
  dealReservationPaid,
  dealReservationReceived,
} from "../lib/deal-payment";
import { stagesAfterPayment } from "../lib/payment-stage";
import { receiptPayments } from "../lib/receipt-payment";
import { lineVat } from "../lib/vat";
import { keptLineIds, lineTotals, retermedLineIds } from "../lib/bill-lines";
import { reschedule } from "../lib/reschedule";
import { applyStageChange } from "@/features/deals/lib/apply-stage-change";
import { logError } from "@/lib/logger";
import { canAccessResource, requireAuthorizationContext } from "@/lib/permissions/authorization";
import { canManageBilling, type AuthorizationContext } from "@/lib/permissions/policy";
import {
  databaseFailure,
  failure,
  notFoundFailure,
  success,
  validationFailure,
  validationFailureFromZod,
  type ActionResult,
} from "@/lib/types/action-result";
import {
  billSchema,
  paymentSchema,
  removePaymentSchema,
  slipMethods,
} from "../schemas/billing.schema";

/** Thrown to roll back a void that would leave the deal past a payment gate it no longer meets. */
class StageNeedsPayment extends Error {}
/** A bill edit would drop a line that has payments; the line's label is the message. */
class LineHasPayments extends Error {}

async function requireBillingManager() {
  const context = await requireAuthorizationContext();
  return canManageBilling(context) ? context : null;
}

function refresh(dealId: string, propertyIds: string[]) {
  revalidatePath("/billing");
  revalidatePath(`/billing/${dealId}`);
  revalidatePath("/payments");
  // Every payment has its AR (and a reservation its LOI) on Paperwork.
  revalidatePath("/paperwork");
  revalidatePath("/pipeline");
  revalidatePath("/properties");
  revalidatePath("/developments", "layout");
  for (const id of propertyIds) {
    revalidatePath(`/properties/${id}`);
    revalidatePath(`/properties/${id}/units`);
    revalidatePath(`/properties/${id}/access`);
  }
}

const notManager = () => failure(permissionDenied("You don't have permission to manage billing."));

const LEAD_NOT_BILLABLE = "Move this lead to Opportunity before billing it.";

/** Billing reaches only the opportunities in the user's data access. */
const dealInScope = (context: AuthorizationContext, dealId: string) =>
  canAccessResource(context, { type: "deal", id: dealId });

/** Creates the opportunity's bill, or updates it; the broker billed is the opportunity's broker. */
export async function saveBill(
  input: unknown,
): Promise<ActionResult<{ id: string; receiptsWaiting?: string }>> {
  const context = await requireBillingManager();
  if (!context) return notManager();
  const parsed = billSchema.safeParse(input);
  if (!parsed.success) return validationFailureFromZod(parsed.error);
  const value = parsed.data;
  const itemsTotal = value.items.reduce((sum, item) => sum + item.unitPrice, 0);
  const miscellaneousFee = value.items.reduce((sum, item) => sum + item.miscellaneousFee, 0);
  const vatAmount = value.items.reduce(
    (sum, item) => sum + lineVat(item.unitPrice, item.vatRate),
    0,
  );
  const itemsLabel = value.items
    .map((item) => item.unitLabel)
    .join(" + ")
    .slice(0, 220);

  try {
    if (!(await dealInScope(context, value.dealId))) return notFoundFailure("Opportunity");
    const outcome = await db.transaction(async (tx) => {
      const deal = await lockDealForInventory(tx, context.organizationId, value.dealId);
      if (!deal) return { kind: "missing" as const };
      if (deal.slug === "leads") return { kind: "refused" as const, message: LEAD_NOT_BILLABLE };
      const held = await inventoryHeldElsewhere(tx, deal);
      if (held) return { kind: "refused" as const, message: held };

      const [existing] = await tx
        .select({
          id: bills.id,
          itemsTotal: bills.itemsTotal,
          miscellaneousFee: bills.miscellaneousFee,
          reservationDiscount: bills.reservationDiscount,
          vatAmount: bills.vatAmount,
        })
        .from(bills)
        .where(eq(bills.dealId, value.dealId))
        .for("update");
      const reservationDiscount =
        value.reservationDiscount ?? Number(existing?.reservationDiscount ?? 0);
      if (reservationDiscount > itemsTotal)
        return {
          kind: "refused" as const,
          message: "The reservation discount cannot exceed the selling price.",
        };
      const total = itemsTotal - reservationDiscount + vatAmount + miscellaneousFee;
      // A ₱0 bill would read as paid in full and open the stage gates with nothing paid.
      if (total <= 0)
        return { kind: "refused" as const, message: "The bill total must be more than ₱0." };
      // Commissions were split from the net price when the deal was won.
      if (
        deal.isWonStage &&
        existing &&
        toCents(itemsTotal - reservationDiscount) !==
          toCents(Number(existing.itemsTotal) - Number(existing.reservationDiscount))
      )
        return {
          kind: "refused" as const,
          message:
            "This opportunity is won and its commissions are set. Reopen it to change the price.",
        };
      if (existing) {
        const [{ paid }] = await tx
          .select({ paid: billPaid() })
          .from(bills)
          .where(eq(bills.id, existing.id));
        if (total < Number(paid))
          return {
            kind: "refused" as const,
            message: `The total cannot be less than the ${formatMoney(Number(paid))} already paid.`,
          };
      }

      const fields = {
        brokerUserId: deal.brokerUserId,
        itemsLabel,
        itemsTotal: toAmount(itemsTotal),
        miscellaneousFee: toAmount(miscellaneousFee),
        reservationDiscount: toAmount(reservationDiscount),
        vatAmount: toAmount(vatAmount),
        notes: value.notes,
        ...(value.applicantDetails === undefined
          ? {}
          : { applicantDetails: value.applicantDetails }),
        updatedBy: context.userId,
        updatedAt: new Date(),
      };
      const [saved] = existing
        ? await tx
            .update(bills)
            .set(fields)
            .where(eq(bills.id, existing.id))
            .returning({ id: bills.id })
        : await tx
            .insert(bills)
            .values({
              ...fields,
              organizationId: context.organizationId,
              dealId: value.dealId,
              createdBy: context.userId,
            })
            .returning({ id: bills.id });
      // A line keeps its unit or slot only when it is still this opportunity's.
      const dealUnits = new Set(deal.unitIds);
      const dealSlots = new Set(deal.parkingSlotIds ?? []);
      const items = value.items.map((item, position) => ({
        billId: saved.id,
        position,
        unitId: item.unitId && dealUnits.has(item.unitId) ? item.unitId : null,
        parkingSlotId:
          item.parkingSlotId && dealSlots.has(item.parkingSlotId) ? item.parkingSlotId : null,
        houseImprovement: item.houseImprovement,
        unitLabel: item.unitLabel,
        unitPrice: toAmount(item.unitPrice),
        miscellaneousFee: toAmount(item.miscellaneousFee),
        vatRate: toAmount(item.vatRate),
        reservationFee: toAmount(item.reservationFee),
        monthlyAmortization: toAmount(item.monthlyAmortization),
      }));
      // A line that still bills the same unit or slot keeps its id, and with it its own schedule
      // and payments; a removed line's payments become unassigned.
      const before = await tx
        .select({
          id: billItems.id,
          unitId: billItems.unitId,
          parkingSlotId: billItems.parkingSlotId,
          houseImprovement: billItems.houseImprovement,
          unitLabel: billItems.unitLabel,
          unitPrice: billItems.unitPrice,
          vatRate: billItems.vatRate,
          miscellaneousFee: billItems.miscellaneousFee,
          reservationFee: billItems.reservationFee,
          monthlyAmortization: billItems.monthlyAmortization,
          miscOnBalance: billItems.miscOnBalance,
        })
        .from(billItems)
        .where(eq(billItems.billId, saved.id));
      const kept = keptLineIds(before, items);
      const keptIds = kept.filter((id): id is string => Boolean(id));
      // A line with payments can't be dropped: they would belong to no line and the other lines
      // could then take that money again.
      const dropped = before.filter((line) => !keptIds.includes(line.id));
      if (dropped.length) {
        const [paidLine] = await tx
          .select({ label: billItems.unitLabel })
          .from(payments)
          .innerJoin(billItems, eq(billItems.id, payments.billItemId))
          .where(
            and(
              inArray(
                payments.billItemId,
                dropped.map((line) => line.id),
              ),
              isNull(payments.deletedAt),
            ),
          )
          .limit(1);
        if (paidLine) throw new LineHasPayments(paidLine.label);
      }
      await tx
        .delete(billItems)
        .where(
          keptIds.length
            ? and(eq(billItems.billId, saved.id), notInArray(billItems.id, keptIds))
            : eq(billItems.billId, saved.id),
        );
      for (const [index, item] of items.entries()) {
        const id = kept[index];
        if (id) await tx.update(billItems).set(item).where(eq(billItems.id, id));
        else await tx.insert(billItems).values(item);
      }
      // A unit whose figures changed gets its schedule made again from them: its saved one would
      // no longer add up, or would keep the old reservation and monthly amounts.
      const retermed = retermedLineIds(
        before,
        existing?.reservationDiscount ?? "0",
        items.map((item, index) => ({ ...item, id: kept[index] })),
        toAmount(reservationDiscount),
      );
      // A schedule staff saved is made again with the new figures but keeps its months and dates.
      if (retermed.length) {
        const savedRows = await tx
          .select({
            billItemId: billScheduleRows.billItemId,
            label: billScheduleRows.label,
            dueOn: billScheduleRows.dueOn,
            amount: billScheduleRows.amount,
          })
          .from(billScheduleRows)
          .where(inArray(billScheduleRows.billItemId, retermed))
          .orderBy(asc(billScheduleRows.position));
        await tx.delete(billScheduleRows).where(inArray(billScheduleRows.billItemId, retermed));
        const oldParts = lineTotals(before, existing?.reservationDiscount ?? "0");
        const newParts = lineTotals(items, toAmount(reservationDiscount));
        for (const id of retermed) {
          const rows = savedRows.filter((row) => row.billItemId === id);
          const index = kept.indexOf(id);
          const was = before.findIndex((line) => line.id === id);
          if (!rows.length || index < 0 || was < 0) continue;
          const remade = reschedule(
            rows,
            {
              total: newParts[index].total,
              misc: newParts[index].misc,
              reservationFee: items[index].reservationFee,
              monthlyAmortization: items[index].monthlyAmortization,
            },
            oldParts[was].misc,
            before[was].miscOnBalance,
          );
          // A line now priced at ₱0 has nothing left to schedule; it keeps no rows.
          if (!remade.length) continue;
          await tx.insert(billScheduleRows).values(
            remade.map((row, position) => ({
              billId: saved.id,
              billItemId: id,
              position,
              ...row,
            })),
          );
        }
      }

      await tx.insert(auditLogs).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        action: existing ? "update" : "create",
        entityType: "bill",
        entityId: saved.id,
        oldValues: existing ?? null,
        newValues: {
          dealId: value.dealId,
          brokerUserId: deal.brokerUserId,
          items: value.items,
          unitPrice: fields.itemsTotal,
          miscellaneousFee: fields.miscellaneousFee,
          reservationDiscount: fields.reservationDiscount,
          vatAmount: fields.vatAmount,
          total: toAmount(total),
          applicantDetailsUpdated: value.applicantDetails !== undefined,
          schedulesRemade: retermed,
        },
      });
      const propertyIds = await syncBillingInventory(tx, context, deal);
      return { kind: "saved" as const, id: saved.id, propertyIds };
    });

    if (outcome.kind === "missing") return notFoundFailure("Opportunity");
    if (outcome.kind === "refused") return validationFailure(outcome.message);
    refresh(value.dealId, outcome.propertyIds);
    // The bill is saved; an AR that can't become a payment yet waits for the next save, and
    // whoever saved is told why.
    const results = await recordReceiptPayments(context, value.dealId, outcome.id).catch(
      (error) => {
        logError("AR payments not recorded", error, {
          operation: "billing_receipt_payment",
          dealId: value.dealId,
        });
        return [];
      },
    );
    const refused = results.flatMap((result) => (result.success ? [] : [result.error.message]));
    return success({
      id: outcome.id,
      ...(refused.length && {
        receiptsWaiting: `${refused.length === 1 ? "An AR" : `${refused.length} ARs`} not recorded yet: ${[...new Set(refused)].join(" ")}`,
      }),
    });
  } catch (error) {
    if (error instanceof LineHasPayments)
      return validationFailure(
        `${error.message} has payments. Move them to another unit or remove them before taking it off the bill.`,
      );
    if (error instanceof InventoryUnavailable) return failure(conflict(error.message));
    logError("Bill save failed", error, { operation: "billing_save_bill" });
    return databaseFailure("Couldn't save the bill.");
  }
}

/**
 * Each of the deal's ARs not yet a payment (or only `onlyId`) becomes one on the bill, on the
 * unit it was for (else the first). One refused by the payment rules stays waiting and is tried
 * again on the next save. Returns what happened to each.
 */
async function recordReceiptPayments(
  context: AuthorizationContext,
  dealId: string,
  billId: string,
  onlyId?: string,
): Promise<ActionResult<{ id: string; message: string }>[]> {
  const waiting = await db
    .select({
      id: acknowledgementReceipts.id,
      amount: acknowledgementReceipts.amount,
      paidOn: acknowledgementReceipts.paidOn,
      method: acknowledgementReceipts.method,
      classification: acknowledgementReceipts.classification,
      referenceNo: acknowledgementReceipts.referenceNo,
      notes: acknowledgementReceipts.notes,
      slipDocumentId: acknowledgementReceipts.transactionSlipDocumentId,
      unitIds: acknowledgementReceipts.unitIds,
      parkingSlotIds: acknowledgementReceipts.parkingSlotIds,
      fields: acknowledgementReceipts.fields,
    })
    .from(acknowledgementReceipts)
    .where(
      and(
        eq(acknowledgementReceipts.organizationId, context.organizationId),
        eq(acknowledgementReceipts.dealId, dealId),
        isNull(acknowledgementReceipts.paymentId),
        isNull(acknowledgementReceipts.voidedAt),
        onlyId ? eq(acknowledgementReceipts.id, onlyId) : undefined,
      ),
    )
    .orderBy(asc(acknowledgementReceipts.createdAt));
  if (!waiting.length) return [];
  const lines = await db
    .select({
      id: billItems.id,
      unitId: billItems.unitId,
      parkingSlotId: billItems.parkingSlotId,
      houseImprovement: billItems.houseImprovement,
      unitPrice: billItems.unitPrice,
      reservationFee: billItems.reservationFee,
    })
    .from(billItems)
    .where(eq(billItems.billId, billId))
    .orderBy(asc(billItems.position));
  const results: ActionResult<{ id: string; message: string }>[] = [];
  for (const receipt of waiting) {
    // One payment per line the AR paid for, recorded together or not at all.
    const parsed = z.array(paymentSchema).safeParse(receiptPayments(receipt, billId, lines));
    const result = parsed.success
      ? await recordPaymentAs(context, parsed.data, undefined, {
          id: receipt.id,
          slipDocumentId: receipt.slipDocumentId,
        })
      : validationFailureFromZod(parsed.error);
    if (!result.success)
      logError("AR not recorded as a payment", result.error, {
        operation: "billing_receipt_payment",
        receiptId: receipt.id,
      });
    results.push(result);
  }
  return results;
}

/** Records one waiting AR as a payment on its opportunity's bill, from the bill page. */
export async function recordFromReceipt(
  receiptId: string,
): Promise<ActionResult<{ id: string; message: string }>> {
  const context = await requireBillingManager();
  if (!context) return notManager();
  if (!z.uuid().safeParse(receiptId).success) return notFoundFailure("AR");
  const [receipt] = await db
    .select({ dealId: acknowledgementReceipts.dealId, billId: bills.id })
    .from(acknowledgementReceipts)
    .leftJoin(bills, eq(bills.dealId, acknowledgementReceipts.dealId))
    .where(
      and(
        eq(acknowledgementReceipts.id, receiptId),
        eq(acknowledgementReceipts.organizationId, context.organizationId),
        isNull(acknowledgementReceipts.paymentId),
        isNull(acknowledgementReceipts.voidedAt),
      ),
    )
    .limit(1);
  if (!receipt?.dealId) return notFoundFailure("AR");
  if (!(await dealInScope(context, receipt.dealId))) return notFoundFailure("AR");
  if (!receipt.billId) return validationFailure("Create the bill first.");
  const [result] = await recordReceiptPayments(context, receipt.dealId, receipt.billId, receiptId);
  return result ?? validationFailure("This AR is already recorded as a payment.");
}

export async function recordPayment(
  input: unknown,
  transactionSlip?: File,
): Promise<ActionResult<{ id: string; message: string }>> {
  const context = await requireBillingManager();
  if (!context) return notManager();
  const parsed = paymentSchema.safeParse(input);
  if (!parsed.success) return validationFailureFromZod(parsed.error);
  const value = parsed.data;
  if (slipMethods.includes(value.method)) {
    if (!(transactionSlip instanceof File))
      return validationFailure("Upload a transaction slip before recording the payment.");
    const error = await documentFileError(transactionSlip, requirementFileTypes);
    if (error) return validationFailure(error);
  } else if (transactionSlip !== undefined) {
    return validationFailure(
      "Transaction slips are only accepted for Online and Bank transfer payments.",
    );
  }
  return recordPaymentAs(context, [value], transactionSlip);
}

/** A share of an AR the payment rules refused, after another share was written. */
class PartRefused extends Error {}
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Records a checked payment on its bill: the balance and fee rules, the inventory, then the stage
 * moves it unlocks. An AR becoming a payment comes through here too, without a slip, and is
 * linked to the payment in the same transaction.
 */
async function recordPaymentAs(
  context: AuthorizationContext,
  /** One payment, or an AR's shares across its lines, recorded all together or not at all. */
  parts: z.output<typeof paymentSchema>[],
  transactionSlip?: File,
  /** The AR it comes from, with the slip uploaded with it. */
  fromReceipt?: { id: string; slipDocumentId: string | null },
): Promise<ActionResult<{ id: string; message: string }>> {
  let storedKey: string | undefined;
  let savedPaymentId: string | undefined;

  try {
    const slipBody = transactionSlip ? Buffer.from(await transactionSlip.arrayBuffer()) : null;
    const recordOne = async (tx: Transaction, value: z.output<typeof paymentSchema>) => {
      const [target] = await tx
        .select({ dealId: bills.dealId })
        .from(bills)
        .where(and(eq(bills.id, value.billId), eq(bills.organizationId, context.organizationId)));
      if (!target || !(await dealInScope(context, target.dealId)))
        return { kind: "missing" as const };
      const deal = await lockDealForInventory(tx, context.organizationId, target.dealId);
      if (!deal) return { kind: "missing" as const };
      if (deal.isLostStage || deal.isCancelledStage)
        return {
          kind: "refused" as const,
          message: "This opportunity is lost or cancelled. Reopen it to record a payment.",
        };
      if (deal.slug === "leads") return { kind: "refused" as const, message: LEAD_NOT_BILLABLE };
      const held = await inventoryHeldElsewhere(tx, deal);
      if (held) return { kind: "refused" as const, message: held };
      // Any payment typed in by hand while an AR waits could count that money twice (a Full
      // payment settles the bill and leaves the AR stuck), so the AR goes first.
      if (!fromReceipt && (await receiptWaiting(tx, deal.id)))
        return {
          kind: "refused" as const,
          message:
            "This opportunity has an AR waiting. Use Record from AR on the bill, or void the AR, first.",
        };
      // All billing changes lock deal, bill, then inventory in the same order as stage moves.
      const [bill] = await tx
        .select({
          id: bills.id,
          dealId: bills.dealId,
          total: billTotal,
          reservationDiscount: bills.reservationDiscount,
        })
        .from(bills)
        .where(and(eq(bills.id, value.billId), eq(bills.organizationId, context.organizationId)))
        .for("update");
      if (!bill) return { kind: "missing" as const };
      const [{ paid, reservationFee, reservationPaid, monthlyAmount }] = await tx
        .select({
          paid: billPaid(),
          reservationFee: dealReservationFee,
          monthlyAmount: dealMonthlyAmortization,
          reservationPaid: billPaid("reservation"),
        })
        .from(bills)
        .innerJoin(deals, eq(deals.id, bills.dealId))
        .where(eq(bills.id, bill.id));
      let balance = Number(bill.total) - Number(paid);
      // What the whole bill still owes: a line's own balance can't take more than this (payments
      // on no line, say from before lines, count against the bill too).
      const billBalance = balance;
      let fee = Number(reservationFee ?? 0);
      let feePaid = Number(reservationPaid ?? 0);
      let monthly = Number(monthlyAmount ?? 0);
      // Each unit or parking slot is paid on its own: its balance, and its share of the fees.
      const lines = await tx
        .select({
          id: billItems.id,
          unitPrice: billItems.unitPrice,
          vatRate: billItems.vatRate,
          miscellaneousFee: billItems.miscellaneousFee,
          reservationFee: billItems.reservationFee,
          monthlyAmortization: billItems.monthlyAmortization,
          houseImprovement: billItems.houseImprovement,
        })
        .from(billItems)
        .where(eq(billItems.billId, bill.id))
        .orderBy(asc(billItems.position));
      // A bill of one line needs no pick.
      const index =
        lines.length === 1 && !value.billItemId
          ? 0
          : lines.findIndex((line) => line.id === value.billItemId);
      const billItemId = lines[index]?.id ?? null;
      if (lines.length) {
        if (index < 0)
          return { kind: "refused" as const, message: "Select the unit this payment is for." };
        const totals = lineTotals(lines, bill.reservationDiscount).map((line) => line.total);
        const part = totals[index];
        const whole = totals.reduce((sum, total) => sum + total, 0);
        const [line] = await tx
          .select({
            paid: sql<string>`coalesce(sum(${payments.amount}), 0)`,
            reservation: sql<string>`coalesce(sum(${payments.amount}) filter (where ${payments.classification} = 'reservation'), 0)`,
          })
          .from(payments)
          .where(and(eq(payments.billItemId, lines[index].id), isNull(payments.deletedAt)));
        balance = part / 100 - Number(line.paid);
        // The line's own terms, else its share of the opportunity's; a House improvement has its
        // own or none, never a share of the units' and parking's quote.
        const own = lines[index];
        fee =
          own.reservationFee !== null
            ? Number(own.reservationFee)
            : !own.houseImprovement && whole
              ? (fee * part) / whole
              : 0;
        monthly =
          own.monthlyAmortization !== null
            ? Number(own.monthlyAmortization)
            : !own.houseImprovement && whole
              ? (monthly * part) / whole
              : 0;
        feePaid = Number(line.reservation);
      }
      if (toCents(value.amount) > toCents(billBalance))
        return {
          kind: "refused" as const,
          message:
            billBalance <= 0
              ? "This bill is already fully paid."
              : `The payment is more than the bill's ${formatAmount(billBalance)} balance.`,
        };
      if (toCents(value.amount) > toCents(balance))
        return {
          kind: "refused" as const,
          message:
            balance <= 0
              ? "This is already fully paid."
              : `The payment is more than the ${formatAmount(balance)} balance.`,
        };
      if (value.classification === "full_payment" && toCents(value.amount) < toCents(balance))
        return {
          kind: "refused" as const,
          message: `A full payment must cover the whole ${formatAmount(balance)} balance. Use Monthly for part of it.`,
        };
      // A Reservation may go above the fee but must cover what is left of it (or the balance, if smaller).
      const reservationDue = Math.min(fee - feePaid, balance);
      if (value.classification === "reservation" && toCents(value.amount) < toCents(reservationDue))
        return {
          kind: "refused" as const,
          message: `A reservation must be at least the ${formatAmount(reservationDue)} reservation fee.`,
        };
      if (value.classification === "monthly") {
        // Monthly payments start only after the reservation fee (or any reservation, if none is set) is paid.
        if (toCents(reservationDue) > 0 || !(feePaid > 0))
          return {
            kind: "refused" as const,
            message: "Pay the reservation fee before recording a monthly payment.",
          };
        const monthlyDue = Math.min(monthly, balance);
        if (toCents(value.amount) < toCents(monthlyDue))
          return {
            kind: "refused" as const,
            message: `A monthly payment must be at least the ${formatAmount(monthlyDue)} monthly amortization.`,
          };
      }

      let transactionSlipDocumentId = fromReceipt?.slipDocumentId ?? null;
      if (transactionSlip && slipBody) {
        transactionSlipDocumentId = randomUUID();
        storedKey = `${context.organizationId}/payments/${transactionSlipDocumentId}.${requirementFileTypes[transactionSlip.type]}`;
        await getDocumentStorage().put(storedKey, slipBody);
        await tx.insert(documents).values({
          id: transactionSlipDocumentId,
          organizationId: context.organizationId,
          dealId: bill.dealId,
          name: transactionSlip.name.slice(0, 220),
          documentType: "transaction_slip",
          category: "payment",
          isSensitive: true,
          status: "final",
          storageKey: storedKey,
          mimeType: transactionSlip.type,
          fileSizeBytes: transactionSlip.size,
          checksumSha256: createHash("sha256").update(slipBody).digest("hex"),
          createdBy: context.userId,
        });
        await tx.insert(auditLogs).values({
          organizationId: context.organizationId,
          actorUserId: context.userId,
          action: "create",
          entityType: "document",
          entityId: transactionSlipDocumentId,
          newValues: { documentType: "transaction_slip", billId: bill.id, dealId: bill.dealId },
        });
      }
      const [payment] = await tx
        .insert(payments)
        .values({
          organizationId: context.organizationId,
          billId: bill.id,
          billItemId,
          amount: toAmount(value.amount),
          paidOn: value.paidOn,
          method: value.method,
          classification: value.classification,
          referenceNo: value.referenceNo,
          bank: value.bank,
          branch: value.branch,
          transactionSlipDocumentId,
          notes: value.notes,
          recordedBy: context.userId,
          receiptId: fromReceipt?.id ?? null,
        })
        .returning({ id: payments.id });
      await tx.insert(auditLogs).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        action: "create",
        entityType: "payment",
        entityId: payment.id,
        newValues: {
          billId: bill.id,
          billItemId,
          dealId: bill.dealId,
          amount: toAmount(value.amount),
          paidOn: value.paidOn,
          method: value.method,
          classification: value.classification,
          referenceNo: value.referenceNo,
          transactionSlipDocumentId,
        },
      });
      const propertyIds = await syncBillingInventory(tx, context, deal);
      const stages = await tx
        .select({
          id: pipelineStages.id,
          name: pipelineStages.name,
          slug: pipelineStages.slug,
          isWonStage: pipelineStages.isWonStage,
        })
        .from(pipelineStages)
        .where(
          and(
            eq(pipelineStages.organizationId, context.organizationId),
            eq(pipelineStages.isActive, true),
          ),
        );
      return {
        kind: "saved" as const,
        id: payment.id,
        dealId: bill.dealId,
        propertyIds,
        nextStages: stagesAfterPayment(value.classification, deal.slug, stages),
      };
    };
    const outcome = await db.transaction(async (tx) => {
      // An AR becomes a payment once: lock it first, so a second save at the same moment waits
      // here and then finds it already linked.
      if (fromReceipt) {
        const [waiting] = await tx
          .select({ id: acknowledgementReceipts.id })
          .from(acknowledgementReceipts)
          .where(
            and(
              eq(acknowledgementReceipts.id, fromReceipt.id),
              isNull(acknowledgementReceipts.paymentId),
              isNull(acknowledgementReceipts.voidedAt),
            ),
          )
          .for("update");
        if (!waiting)
          return { kind: "refused" as const, message: "This AR is already recorded or voided." };
      }
      const saved: Extract<Awaited<ReturnType<typeof recordOne>>, { kind: "saved" }>[] = [];
      for (const part of parts) {
        const result = await recordOne(tx, part);
        if (result.kind !== "saved") {
          // A later share refused: undo the earlier ones, so an AR is never half recorded.
          if (saved.length) throw new PartRefused(result.kind === "refused" ? result.message : "");
          return result;
        }
        saved.push(result);
      }
      if (fromReceipt)
        await tx
          .update(acknowledgementReceipts)
          .set({ paymentId: saved[0].id })
          .where(eq(acknowledgementReceipts.id, fromReceipt.id));
      return {
        ...saved.at(-1)!,
        id: saved[0].id,
        propertyIds: [...new Set(saved.flatMap((one) => one.propertyIds))],
      };
    });

    if (outcome.kind === "missing") return notFoundFailure("Bill");
    if (outcome.kind === "refused") return validationFailure(outcome.message);
    savedPaymentId = outcome.id;
    refresh(outcome.dealId, outcome.propertyIds);
    // After the payment commits, so a refused move or one awaiting approval never loses the payment.
    // One stage at a time; stop at the first move that is refused or sent for approval.
    let movedTo = "";
    let stopped = "";
    if (context.permissions.has("deals.change_stage"))
      for (const stage of outcome.nextStages) {
        const moved = await applyStageChange(context, {
          dealId: outcome.dealId,
          stageId: stage.id,
        });
        if (!moved.success) {
          const missing = missingPaymentOf(moved.error.details);
          stopped =
            missing === "reservation"
              ? "Reservation fee not fully paid yet."
              : missing === "first-month"
                ? "Monthly amortization not fully paid yet."
                : `Not moved to ${stage.name}.`;
          break;
        }
        if (moved.data.approvalRequested) {
          stopped = `Sent to ${stage.name} for approval.`;
          break;
        }
        movedTo = `Moved to ${stage.name}.`;
      }
    const message = ["Payment recorded.", movedTo, stopped].filter(Boolean).join(" ");
    return success({ id: outcome.id, message });
  } catch (error) {
    if (error instanceof PartRefused)
      return validationFailure(error.message || "Couldn't record this AR.");
    if (storedKey && !savedPaymentId)
      await getDocumentStorage()
        .remove(storedKey)
        .catch(() => undefined);
    if (savedPaymentId) {
      logError("Payment saved but follow-up failed", error, {
        operation: "billing_record_payment",
        paymentId: savedPaymentId,
      });
      return success({
        id: savedPaymentId,
        message:
          "Payment recorded. Automatic updates couldn't finish; refresh the bill to check its status.",
      });
    }
    if (error instanceof InventoryUnavailable) return failure(conflict(error.message));
    logError("Payment record failed", error, {
      operation: "billing_record_payment",
    });
    return databaseFailure("Couldn't save the payment.");
  }
}

/** Voids a payment recorded by mistake; it stays in the audit log. */
export async function removePayment(input: unknown): Promise<ActionResult<{ id: string }>> {
  const context = await requireBillingManager();
  if (!context) return notManager();
  const parsed = removePaymentSchema.safeParse(input);
  if (!parsed.success) return validationFailureFromZod(parsed.error);

  try {
    const outcome = await db.transaction(async (tx) => {
      const [target] = await tx
        .select({ billId: payments.billId, dealId: bills.dealId, receiptId: payments.receiptId })
        .from(payments)
        .innerJoin(bills, eq(payments.billId, bills.id))
        .where(
          and(
            eq(payments.id, parsed.data.id),
            eq(payments.organizationId, context.organizationId),
            isNull(payments.deletedAt),
          ),
        );
      if (!target || !(await dealInScope(context, target.dealId))) return null;
      const deal = await lockDealForInventory(tx, context.organizationId, target.dealId);
      if (!deal) return null;
      const [bill] = await tx
        .select({ id: bills.id })
        .from(bills)
        .where(and(eq(bills.id, target.billId), eq(bills.organizationId, context.organizationId)))
        .for("update");
      if (!bill) return null;
      // The stage the deal sits in was reached on its payments; voiding one it stands on would strand
      // it. Won stands on both gates, and a reserved or won deal always keeps some reservation money.
      const gates = deal.isWonStage
        ? [dealFirstMonthPaid, dealReservationPaid, dealReservationReceived]
        : deal.slug === "reservation"
          ? [dealReservationPaid, dealReservationReceived]
          : [];
      const gatesMet = async () =>
        Promise.all(
          gates.map(
            async (gate) =>
              (await tx.select({ met: gate }).from(deals).where(eq(deals.id, deal.id)))[0]?.met ===
              true,
          ),
        );
      const metBefore = await gatesMet();
      // A share of an AR goes with the AR's other shares, so the AR is never half recorded.
      const removedRows = await tx
        .update(payments)
        .set({ deletedAt: new Date() })
        .where(
          and(
            target.receiptId
              ? or(eq(payments.id, parsed.data.id), eq(payments.receiptId, target.receiptId))
              : eq(payments.id, parsed.data.id),
            eq(payments.organizationId, context.organizationId),
            isNull(payments.deletedAt),
          ),
        )
        .returning({
          id: payments.id,
          billId: payments.billId,
          amount: payments.amount,
        });
      if (!removedRows.length) return null;
      const removed = removedRows.find((row) => row.id === parsed.data.id) ?? removedRows[0];
      // The AR waits to be recorded again.
      if (target.receiptId)
        await tx
          .update(acknowledgementReceipts)
          .set({ paymentId: null })
          .where(eq(acknowledgementReceipts.id, target.receiptId));
      // Only what this void breaks is refused: a gate already unmet (e.g. an older deal) never blocks.
      const metAfter = await gatesMet();
      if (metBefore.some((met, index) => met && !metAfter[index])) throw new StageNeedsPayment();
      await tx.insert(auditLogs).values(
        removedRows.map((row) => ({
          organizationId: context.organizationId,
          actorUserId: context.userId,
          action: "delete",
          entityType: "payment",
          entityId: row.id,
          oldValues: { billId: row.billId, amount: row.amount, receiptId: target.receiptId },
        })),
      );
      // A move waiting for approval on the payment just removed can no longer go through.
      const met = async (gate: typeof dealFirstMonthPaid) =>
        (await tx.select({ met: gate }).from(deals).where(eq(deals.id, deal.id)))[0]?.met === true;
      const waiting = await tx
        .select({
          id: dealStageChangeRequests.id,
          toWon: pipelineStages.isWonStage,
          toSlug: pipelineStages.slug,
        })
        .from(dealStageChangeRequests)
        .innerJoin(pipelineStages, eq(pipelineStages.id, dealStageChangeRequests.toStageId))
        .where(
          and(
            eq(dealStageChangeRequests.dealId, deal.id),
            eq(dealStageChangeRequests.status, "pending"),
          ),
        );
      const stale: string[] = [];
      for (const request of waiting)
        if (
          (request.toWon && !(await met(dealFirstMonthPaid))) ||
          (request.toSlug === "reservation" && !(await met(dealReservationPaid)))
        )
          stale.push(request.id);
      if (stale.length)
        await tx
          .update(dealStageChangeRequests)
          .set({
            status: "cancelled",
            decidedBy: context.userId,
            decidedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(inArray(dealStageChangeRequests.id, stale));
      const propertyIds = await syncBillingInventory(tx, context, deal);
      return { id: removed.id, dealId: deal.id, propertyIds };
    });
    if (!outcome) return notFoundFailure("Payment");
    refresh(outcome.dealId, outcome.propertyIds);
    return success({ id: outcome.id });
  } catch (error) {
    if (error instanceof InventoryUnavailable) return failure(conflict(error.message));
    if (error instanceof StageNeedsPayment)
      return failure(
        conflict("The opportunity's stage depends on this payment. Move it back a stage first."),
      );
    logError("Payment removal failed", error, {
      operation: "billing_remove_payment",
    });
    return databaseFailure("Couldn't remove the payment.");
  }
}
