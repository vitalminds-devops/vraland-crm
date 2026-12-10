"use server";

import { createHash, randomUUID } from "node:crypto";

import { and, eq, inArray, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { db } from "@/db";
import {
  acknowledgementReceipts,
  auditLogs,
  contacts,
  dealContacts,
  deals,
  documents,
  developments,
  floors,
  organizations,
  parkingSlots,
  pipelineStages,
  properties,
  units,
  unitTypes,
  users,
} from "@/db/schema";
import { formatContactName } from "@/features/contacts/lib/helpers";
import { userRoleNames } from "@/features/contacts/lib/assignment";
import { lockDealForInventory } from "@/features/billing/lib/billing-inventory";
import { slipMethods } from "@/features/billing/schemas/billing.schema";
import { InventoryUnavailable, syncDealInventory } from "@/features/deals/lib/deal-inventory";
import { openDealForApprovedContact } from "@/features/deals/lib/open-deal";
import { logError } from "@/lib/logger";
import { canAccessResource, requirePermission } from "@/lib/permissions/authorization";
import { canManageBilling } from "@/lib/permissions/policy";
import { grantedParkingCondition, grantedUnitsCondition } from "@/lib/permissions/property-access";
import { permissionDenied } from "@/lib/errors";
import { getDocumentStorage } from "@/lib/storage/document-storage";
import { documentFileError, requirementFileTypes } from "@/lib/storage/document-validation";
import {
  databaseFailure,
  failure,
  failureFrom,
  success,
  validationFailure,
  validationFailureFromZod,
  type ActionResult,
} from "@/lib/types/action-result";
import { manilaToday } from "@/lib/utils/manila-time";
import { toCents } from "@/lib/utils/money";
import { receiptFields } from "../lib/receipt";
import { receiptDeal, takesReceipt } from "../lib/receipt-deal";
import { mergeReceiptPicks } from "../lib/receipt-picks";
import { receiptSchema } from "../schemas/receipt.schema";

/** The lead couldn't be opened or take this AR's units; its reason is shown as is. */
class LeadNotOpened extends Error {}

/**
 * Records an acknowledgement receipt for money received from a contact and fills its fields from
 * the contact, the picked units and whoever generates it. The contact's lead is opened at Leads
 * when they have none; moving it to Opportunity stays manual. It becomes a recorded payment once
 * the opportunity's bill is created. Online and Bank transfer need the transaction slip, as a
 * recorded payment does.
 */
export async function generateReceipt(
  input: unknown,
  transactionSlip?: File,
): Promise<ActionResult<{ id: string }>> {
  const context = await requirePermission("billing.manage");
  // Like the rest of Billing: managing it needs seeing it too.
  if (!canManageBilling(context))
    return failure(permissionDenied("You don't have permission to manage billing."));
  const parsed = receiptSchema.safeParse(input);
  if (!parsed.success) return validationFailureFromZod(parsed.error);
  const value = parsed.data;
  const { organizationId } = context;
  if (slipMethods.includes(value.method)) {
    if (!(transactionSlip instanceof File))
      return validationFailure("Upload a transaction slip before generating the AR.");
    const error = await documentFileError(transactionSlip, requirementFileTypes);
    if (error) return validationFailure(error);
  } else if (transactionSlip !== undefined) {
    return validationFailure(
      "Transaction slips are only accepted for Online and Bank transfer payments.",
    );
  }
  let storedKey: string | undefined;

  if (!(await canAccessResource(context, { type: "contact", id: value.contactId })))
    return failureFrom("NOT_FOUND", "Couldn't find that contact.");

  try {
    const [[organization], [contact], [development], [property], picked, slots, [me]] =
      await Promise.all([
        db
          .select({ template: organizations.arTemplateStorageKey })
          .from(organizations)
          .where(eq(organizations.id, organizationId)),
        db
          .select({
            firstName: contacts.firstName,
            middleName: contacts.middleName,
            lastName: contacts.lastName,
            agentUserId: contacts.agentUserId,
            approvalStatus: contacts.approvalStatus,
          })
          .from(contacts)
          .where(
            and(
              eq(contacts.id, value.contactId),
              eq(contacts.organizationId, organizationId),
              isNull(contacts.deletedAt),
            ),
          ),
        value.developmentId
          ? db
              .select({
                name: developments.name,
                city: developments.city,
                province: developments.province,
              })
              .from(developments)
              .where(
                and(
                  eq(developments.id, value.developmentId),
                  eq(developments.organizationId, organizationId),
                ),
              )
          : [],
        value.propertyId
          ? db
              .select({ title: properties.title })
              .from(properties)
              .where(
                and(
                  eq(properties.id, value.propertyId),
                  eq(properties.organizationId, organizationId),
                  // The tower must be in the development picked with it.
                  value.developmentId
                    ? eq(properties.developmentId, value.developmentId)
                    : undefined,
                ),
              )
          : [],
        value.unitIds.length
          ? db
              .select({ code: units.identifier, type: unitTypes.name, floor: floors.label })
              .from(units)
              .innerJoin(properties, eq(properties.id, units.propertyId))
              .innerJoin(floors, eq(floors.id, units.floorId))
              .leftJoin(unitTypes, eq(unitTypes.id, units.unitTypeId))
              .where(
                and(
                  inArray(units.id, value.unitIds),
                  eq(properties.organizationId, organizationId),
                  eq(units.propertyId, value.propertyId!),
                  // Only units this user may sell, as Move to Opportunity allows.
                  grantedUnitsCondition(context, {
                    propertyId: units.propertyId,
                    floorId: units.floorId,
                    unitId: units.id,
                  }),
                ),
              )
              .orderBy(units.identifier)
          : [],
        value.parkingSlotIds.length
          ? db
              .select({ code: parkingSlots.identifier })
              .from(parkingSlots)
              .innerJoin(properties, eq(properties.id, parkingSlots.propertyId))
              .where(
                and(
                  inArray(parkingSlots.id, value.parkingSlotIds),
                  eq(properties.organizationId, organizationId),
                  eq(parkingSlots.propertyId, value.propertyId!),
                  grantedParkingCondition(context, {
                    propertyId: parkingSlots.propertyId,
                    parkingSlotId: parkingSlots.id,
                  }),
                ),
              )
              .orderBy(parkingSlots.identifier)
          : [],
        db
          .select({
            firstName: users.firstName,
            lastName: users.lastName,
            roles: userRoleNames(users.id),
          })
          .from(users)
          .where(eq(users.id, context.userId)),
      ]);

    if (!organization?.template)
      return validationFailure("Upload the AR template in Paperwork › AR › Templates first.");
    if (!contact) return failureFrom("NOT_FOUND", "Couldn't find that contact.");
    if (contact.approvalStatus !== "approved")
      return validationFailure("This contact is waiting for approval.");
    if (value.developmentId && !development)
      return validationFailure("Couldn't find that development.");
    if (value.propertyId && !property) return validationFailure("Pick the tower again.");
    if (picked.length !== value.unitIds.length) return validationFailure("Pick the units again.");
    if (slots.length !== value.parkingSlotIds.length)
      return validationFailure("Pick the parking slots again.");

    const fields = receiptFields({
      today: manilaToday(),
      buyerName: formatContactName(contact),
      amount: String(value.amount),
      method: value.method,
      bank: value.bank,
      branch: value.branch,
      referenceNo: value.referenceNo,
      paidOn: value.paidOn,
      classification: value.classification,
      development: development ?? null,
      tower: property?.title ?? null,
      units: picked,
      parking: slots.map((slot) => slot.code),
      receivedBy: [me?.firstName, me?.lastName].filter(Boolean).join(" "),
      receivedDesignation: me?.roles ?? "",
    });

    const slipId = transactionSlip ? randomUUID() : null;
    const slipBody = transactionSlip ? Buffer.from(await transactionSlip.arrayBuffer()) : null;
    if (transactionSlip && slipBody) {
      storedKey = `${organizationId}/payments/${slipId}.${requirementFileTypes[transactionSlip.type]}`;
      await getDocumentStorage().put(storedKey, slipBody);
    }
    const saved = await db.transaction(async (tx) => {
      // One AR at a time per buyer: a second click waits here, then finds the lead this one opens.
      await tx
        .select({ id: contacts.id })
        .from(contacts)
        .where(and(eq(contacts.id, value.contactId), eq(contacts.organizationId, organizationId)))
        .for("update");
      // The contact's open lead or opportunity takes the AR; with none, a new lead does.
      const candidates = await tx
        .select({ id: deals.id, slug: pipelineStages.slug, updatedAt: deals.updatedAt })
        .from(dealContacts)
        .innerJoin(deals, eq(deals.id, dealContacts.dealId))
        .innerJoin(pipelineStages, eq(pipelineStages.id, deals.stageId))
        .where(
          and(
            eq(dealContacts.contactId, value.contactId),
            eq(deals.organizationId, organizationId),
            isNull(deals.deletedAt),
          ),
        );
      const existing = receiptDeal(candidates);
      const opened = existing
        ? success({ id: existing, created: false })
        : await openDealForApprovedContact(tx, context, {
            contactId: value.contactId,
            contactName: `${contact.firstName} ${contact.lastName}`.trim(),
            agentUserId: contact.agentUserId,
            // Its other deals are lost or further along: this AR starts a lead of its own.
            another: candidates.length > 0,
          });
      if (!opened.success) throw new LeadNotOpened(opened.error.message);
      // Money received reserves the units and parking: the lead takes them, so Move to
      // Opportunity starts from them. An opportunity keeps what it already has.
      let propertyIds: string[] = [];
      // Locked, then checked again: a move to Lost or a delete at the same moment would leave the
      // AR on a deal it can never become a payment on.
      const deal = await lockDealForInventory(tx, organizationId, opened.data.id);
      if (!deal || !takesReceipt(deal.slug))
        throw new LeadNotOpened("This buyer's deal just changed. Generate the AR again.");
      if (deal.slug === "leads" && (value.unitIds.length || value.parkingSlotIds.length)) {
        // An earlier AR's units stay held beside this one's.
        const picks = mergeReceiptPicks(deal, {
          propertyId: property ? value.propertyId : null,
          unitIds: value.unitIds,
          parkingSlotIds: value.parkingSlotIds,
        });
        if ("refused" in picks) throw new LeadNotOpened(picks.refused);
        await tx
          .update(deals)
          .set({
            // Kept when this AR names none.
            developmentId: development ? value.developmentId : undefined,
            propertyId: picks.propertyId,
            unitIds: picks.unitIds,
            parkingSlotIds: picks.parkingSlotIds,
            updatedAt: new Date(),
          })
          .where(eq(deals.id, deal.id));
        propertyIds = await syncDealInventory(tx, {
          organizationId,
          actorUserId: context.userId,
          dealId: deal.id,
          propertyId: picks.propertyId,
          unitIds: picks.unitIds,
          parkingSlotIds: picks.parkingSlotIds,
          status: "deposit_paid",
        });
      }
      if (transactionSlip && slipBody && slipId && storedKey) {
        await tx.insert(documents).values({
          id: slipId,
          organizationId,
          dealId: opened.data.id,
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
          organizationId,
          actorUserId: context.userId,
          action: "create",
          entityType: "document",
          entityId: slipId,
          newValues: { documentType: "transaction_slip", dealId: opened.data.id },
        });
      }
      const [receipt] = await tx
        .insert(acknowledgementReceipts)
        .values({
          organizationId,
          contactId: value.contactId,
          dealId: opened.data.id,
          amount: value.amount.toFixed(2),
          paidOn: value.paidOn,
          method: value.method,
          classification: value.classification,
          referenceNo: value.referenceNo || null,
          developmentId: development ? value.developmentId : null,
          propertyId: property ? value.propertyId : null,
          unitIds: value.unitIds,
          parkingSlotIds: value.parkingSlotIds,
          transactionSlipDocumentId: slipId,
          notes: value.notes || null,
          fields,
          createdBy: context.userId,
        })
        .returning({ id: acknowledgementReceipts.id });
      await tx.insert(auditLogs).values({
        organizationId,
        actorUserId: context.userId,
        action: "create",
        entityType: "acknowledgement_receipt",
        entityId: receipt.id,
        newValues: {
          contactId: value.contactId,
          dealId: opened.data.id,
          amount: value.amount.toFixed(2),
          paidOn: value.paidOn,
          method: value.method,
        },
      });
      return { id: receipt.id, dealId: opened.data.id, propertyIds };
    });

    revalidatePath("/paperwork");
    revalidatePath(`/contacts/${value.contactId}`);
    revalidatePath(`/deals/${saved.dealId}`);
    revalidatePath("/pipeline");
    for (const id of saved.propertyIds) {
      revalidatePath(`/properties/${id}`);
      revalidatePath(`/properties/${id}/units`);
    }
    return success({ id: saved.id });
  } catch (error) {
    if (storedKey)
      await getDocumentStorage()
        .remove(storedKey)
        .catch(() => undefined);
    if (error instanceof InventoryUnavailable || error instanceof LeadNotOpened)
      return validationFailure(error.message);
    logError("AR generation failed", error, {
      operation: "receipt_generate",
      contactId: value.contactId,
    });
    return databaseFailure("Couldn't save the AR. Try again.");
  }
}

/**
 * The reservation fee of the picked units and parking slots, to fill in the AR's amount: each
 * unit's from its unit type, each slot's own. Null when none of them has one.
 */
export async function reservationFeeFor(input: {
  unitIds: readonly string[];
  parkingSlotIds: readonly string[];
}): Promise<string | null> {
  const context = await requirePermission("billing.manage");
  const unitIds = input.unitIds.filter((id) => z.uuid().safeParse(id).success);
  const slotIds = input.parkingSlotIds.filter((id) => z.uuid().safeParse(id).success);
  const [unitFees, slotFees] = await Promise.all([
    unitIds.length
      ? db
          .select({
            fee: unitTypes.reservationFee,
            extra: unitTypes.houseImprovementReservationFee,
          })
          .from(units)
          .innerJoin(properties, eq(properties.id, units.propertyId))
          .leftJoin(unitTypes, eq(unitTypes.id, units.unitTypeId))
          .where(
            and(inArray(units.id, unitIds), eq(properties.organizationId, context.organizationId)),
          )
      : [],
    slotIds.length
      ? db
          .select({ fee: parkingSlots.reservationFee })
          .from(parkingSlots)
          .innerJoin(properties, eq(properties.id, parkingSlots.propertyId))
          .where(
            and(
              inArray(parkingSlots.id, slotIds),
              eq(properties.organizationId, context.organizationId),
            ),
          )
      : [],
  ]);
  // A unit's House improvement reservation fee is paid with it.
  const fees = [
    ...unitFees.flatMap((row) => [row.fee, row.extra]),
    ...slotFees.map((row) => row.fee),
  ].flatMap((fee) => (fee === null || fee === undefined ? [] : [fee]));
  return fees.length
    ? (fees.reduce((sum, fee) => sum + (toCents(fee) ?? 0), 0) / 100).toFixed(2)
    : null;
}
