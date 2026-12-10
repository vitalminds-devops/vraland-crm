import "server-only";

import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";

import { db } from "@/db";
import {
  acknowledgementReceipts,
  contacts,
  floors,
  organizations,
  properties,
  units,
  unitTypes,
  users,
} from "@/db/schema";
import { canAccessResource, requirePermission } from "@/lib/permissions/authorization";
import { contactScopeCondition } from "@/lib/permissions/scope";
import { loiFields } from "../lib/loi";

/** Where each paperwork template is kept on the organization, and its name when unnamed. */
const templateColumns = {
  ar: {
    key: organizations.arTemplateStorageKey,
    name: organizations.arTemplateName,
    fallback: "AR template.docx",
  },
  loi: {
    key: organizations.loiTemplateStorageKey,
    name: organizations.loiTemplateName,
    fallback: "LOI template.docx",
  },
};

/** One of the company's paperwork templates, for the Templates list; null when none is uploaded. */
export async function getPaperworkTemplate(kind: keyof typeof templateColumns) {
  const context = await requirePermission("billing.manage");
  const column = templateColumns[kind];
  const [row] = await db
    .select({ storageKey: column.key, name: column.name })
    .from(organizations)
    .where(eq(organizations.id, context.organizationId))
    .limit(1);
  return row?.storageKey ? { storageKey: row.storageKey, name: row.name ?? column.fallback } : null;
}

/** One AR's saved fields and the current template to fill, for its download. */
export async function getReceiptFile(id: string) {
  const context = await requirePermission("billing.view");
  const [row] = await db
    .select({
      contactId: acknowledgementReceipts.contactId,
      paidOn: acknowledgementReceipts.paidOn,
      fields: acknowledgementReceipts.fields,
      waiting: sql<boolean>`${acknowledgementReceipts.paymentId} is null and ${acknowledgementReceipts.voidedAt} is null`,
      storageKey: organizations.arTemplateStorageKey,
    })
    .from(acknowledgementReceipts)
    .innerJoin(organizations, eq(organizations.id, acknowledgementReceipts.organizationId))
    .where(
      and(
        eq(acknowledgementReceipts.id, id),
        eq(acknowledgementReceipts.organizationId, context.organizationId),
      ),
    )
    .limit(1);
  if (!row?.storageKey) return null;
  if (!(await canAccessResource(context, { type: "contact", id: row.contactId }))) return null;
  return {
    storageKey: row.storageKey,
    fields: row.fields,
    waiting: row.waiting,
    fileName: `AR ${row.fields.buyer_name || "receipt"} ${row.paidOn}.docx`,
  };
}

/**
 * A contact's ARs typed in before ARs came from payments and still waiting to be recorded (or
 * voided), newest first. Recorded ones are their payments' ARs now.
 */
export async function listReceipts(by: { contactId: string }) {
  const context = await requirePermission("billing.view");
  return (
    db
      .select({
        id: acknowledgementReceipts.id,
        contactId: acknowledgementReceipts.contactId,
        buyerName: sql<string>`${acknowledgementReceipts.fields}->>'buyer_name'`,
        amount: acknowledgementReceipts.amount,
        paidOn: acknowledgementReceipts.paidOn,
        method: acknowledgementReceipts.method,
        paymentFor: sql<string>`${acknowledgementReceipts.fields}->>'payment_for'`,
        createdAt: acknowledgementReceipts.createdAt,
        creatorFirstName: users.firstName,
        creatorLastName: users.lastName,
      })
      .from(acknowledgementReceipts)
      // Only the ARs of contacts this user may see.
      .innerJoin(contacts, eq(contacts.id, acknowledgementReceipts.contactId))
      .leftJoin(users, eq(users.id, acknowledgementReceipts.createdBy))
      .where(
        and(
          eq(acknowledgementReceipts.organizationId, context.organizationId),
          contactScopeCondition(context),
          eq(acknowledgementReceipts.contactId, by.contactId),
          isNull(acknowledgementReceipts.paymentId),
          isNull(acknowledgementReceipts.voidedAt),
        ),
      )
      .orderBy(desc(acknowledgementReceipts.createdAt))
      .limit(50)
  );
}

/** The letter of intent of an AR typed in before ARs came from payments. */
export async function getLoiFile(receiptId: string) {
  const context = await requirePermission("billing.view");
  const [row] = await db
    .select({
      contactId: acknowledgementReceipts.contactId,
      method: acknowledgementReceipts.method,
      referenceNo: acknowledgementReceipts.referenceNo,
      unitIds: acknowledgementReceipts.unitIds,
      fields: acknowledgementReceipts.fields,
      storageKey: organizations.loiTemplateStorageKey,
    })
    .from(acknowledgementReceipts)
    .innerJoin(organizations, eq(organizations.id, acknowledgementReceipts.organizationId))
    .where(
      and(
        eq(acknowledgementReceipts.id, receiptId),
        eq(acknowledgementReceipts.organizationId, context.organizationId),
      ),
    )
    .limit(1);
  if (!row?.storageKey) return null;
  if (!(await canAccessResource(context, { type: "contact", id: row.contactId }))) return null;
  const picked = row.unitIds.length
    ? await db
        .select({ code: units.identifier, type: unitTypes.name, floor: floors.label })
        .from(units)
        .innerJoin(properties, eq(properties.id, units.propertyId))
        .innerJoin(floors, eq(floors.id, units.floorId))
        .leftJoin(unitTypes, eq(unitTypes.id, units.unitTypeId))
        .where(
          and(
            inArray(units.id, row.unitIds),
            eq(properties.organizationId, context.organizationId),
          ),
        )
        .orderBy(units.identifier)
    : [];
  return {
    storageKey: row.storageKey,
    fields: loiFields({
      method: row.method,
      referenceNo: row.referenceNo,
      receipt: row.fields,
      units: picked,
    }),
    fileName: `LOI ${row.fields.buyer_name || "letter"}.docx`,
  };
}
