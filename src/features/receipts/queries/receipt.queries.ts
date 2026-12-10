import "server-only";

import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";

import { db } from "@/db";
import {
  acknowledgementReceipts,
  contacts,
  developments,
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
 * Paperwork's AR list, newest first: each AR's number, buyer, units and amount. ARs are never
 * deleted (only voided), so numbering them in the order they were made keeps every number fixed.
 * The search matches the buyer, the AR no. or the unit.
 */
export async function listReceiptRows(search?: string) {
  const context = await requirePermission("billing.view");
  // Numbered over every AR of the organization, so a number never depends on who is looking.
  const numbered = db.$with("numbered").as(
    db
      .select({
        receiptId: acknowledgementReceipts.id,
        number:
          sql<number>`(row_number() over (order by ${acknowledgementReceipts.createdAt}, ${acknowledgementReceipts.id}))::int`.as(
            "number",
          ),
      })
      .from(acknowledgementReceipts)
      .where(eq(acknowledgementReceipts.organizationId, context.organizationId)),
  );
  const term = search?.trim();
  const field = (name: string) => sql<string>`${acknowledgementReceipts.fields}->>${name}`;
  return (
    db
      .with(numbered)
      .select({
        id: acknowledgementReceipts.id,
        number: numbered.number,
        contactId: acknowledgementReceipts.contactId,
        buyerName: field("buyer_name"),
        paidOn: acknowledgementReceipts.paidOn,
        amount: acknowledgementReceipts.amount,
        units: field("units"),
        parking: field("parking"),
        tower: field("tower"),
        voided: sql<boolean>`${acknowledgementReceipts.voidedAt} is not null`,
        total: sql<number>`(count(*) over ())::int`,
      })
      .from(acknowledgementReceipts)
      .innerJoin(numbered, eq(numbered.receiptId, acknowledgementReceipts.id))
      // Only the ARs of contacts this user may see.
      .innerJoin(contacts, eq(contacts.id, acknowledgementReceipts.contactId))
      .where(
        and(
          eq(acknowledgementReceipts.organizationId, context.organizationId),
          contactScopeCondition(context),
          term
            ? sql`(${field("buyer_name")} ilike ${`%${term}%`}
              or ${field("units")} ilike ${`%${term}%`}
              or ${field("tower")} ilike ${`%${term}%`}
              or 'AR-' || lpad(${numbered.number}::text, 4, '0') ilike ${`%${term}%`})`
            : undefined,
        ),
      )
      .orderBy(desc(numbered.number))
      .limit(50)
  );
}

/** The ARs made for one contact, or for each of a list of contacts, newest first. */
export async function listReceipts(
  by: { contactId: string } | { contactIds: readonly string[] } | { recent: true },
) {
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
        paymentId: acknowledgementReceipts.paymentId,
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
          "contactId" in by
            ? eq(acknowledgementReceipts.contactId, by.contactId)
            : "contactIds" in by
              ? inArray(acknowledgementReceipts.contactId, [...by.contactIds])
              : undefined,
        ),
      )
      .orderBy(desc(acknowledgementReceipts.createdAt))
      .limit(50)
  );
}

/**
 * What Generate AR starts from for a picked contact: their name, the development and units they
 * prefer (with the units' tower), the developments to choose from, and the branches entered on
 * earlier ARs, by bank, to suggest.
 */
export async function getReceiptFormOptions(contactId: string) {
  const context = await requirePermission("billing.manage");
  if (!(await canAccessResource(context, { type: "contact", id: contactId }))) return null;
  const bank = sql<string>`${acknowledgementReceipts.fields}->>'bank'`;
  const branch = sql<string>`${acknowledgementReceipts.fields}->>'branch'`;
  const [[contact], developmentRows, branchRows] = await Promise.all([
    db
      .select({
        id: contacts.id,
        firstName: contacts.firstName,
        middleName: contacts.middleName,
        lastName: contacts.lastName,
        developmentId: contacts.preferredDevelopmentId,
        unitIds: contacts.preferredUnitIds,
      })
      .from(contacts)
      .where(
        and(
          eq(contacts.id, contactId),
          eq(contacts.organizationId, context.organizationId),
          isNull(contacts.deletedAt),
        ),
      )
      .limit(1),
    db
      .select({ id: developments.id, name: developments.name })
      .from(developments)
      .where(eq(developments.organizationId, context.organizationId))
      .orderBy(asc(developments.name))
      .limit(200),
    db
      .selectDistinct({ bank, branch })
      .from(acknowledgementReceipts)
      .where(
        and(
          eq(acknowledgementReceipts.organizationId, context.organizationId),
          sql`${bank} <> '' and ${branch} <> ''`,
        ),
      )
      .orderBy(bank, branch)
      .limit(500),
  ]);
  if (!contact) return null;
  const unitIds = contact.unitIds ?? [];
  const [first] = unitIds.length
    ? await db
        .select({ propertyId: units.propertyId })
        .from(units)
        .where(inArray(units.id, unitIds))
        .limit(1)
    : [];
  return {
    contact,
    developments: developmentRows,
    branches: branchRows,
    initial: {
      developmentId: contact.developmentId,
      propertyId: first?.propertyId ?? null,
      unitIds,
    },
  };
}

/**
 * One AR's letter of intent: the company's LOI template and its fields, from the AR as it was
 * generated and the units it was for.
 */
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
