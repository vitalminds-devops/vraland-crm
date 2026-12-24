import "server-only";

import { and, asc, desc, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { dealContactMatches } from "@/lib/utils/name-search";

import { db } from "@/db";
import {
  billItems,
  billScheduleRows,
  bills,
  contacts,
  dealContacts,
  deals,
  developments,
  floors,
  organizations,
  parkingSlots,
  payments,
  properties,
  units,
  unitTypes,
  users,
} from "@/db/schema";
import { userRoleNames } from "@/features/contacts/lib/assignment";
import { rowPaidBy } from "@/features/billing/lib/payment-schedule";
import { toCents } from "@/lib/utils/money";
import { formatContactName } from "@/features/contacts/lib/helpers";
import type { paymentMethods } from "@/features/billing/schemas/billing.schema";
import { canAccessResource, requirePermission } from "@/lib/permissions/authorization";
import { dealScopeCondition } from "@/lib/permissions/scope";
import { hasOrganizationWideAccess } from "@/lib/permissions/policy";
import { loiFields } from "../lib/loi";
import {
  mergeReceiptInputs,
  receiptFields,
  receiptSchedule,
  type ReceiptInput,
} from "../lib/receipt";

/** A payment's AR number: every payment of the organization, counted in the order recorded. */
const paymentNumber = sql<number>`(select count(*)::int from ${payments} p2
  where p2.organization_id = ${payments.organizationId}
    and (p2.created_at, p2.id) <= (${payments.createdAt}, ${payments.id}))`;

/**
 * Everything a payment's AR prints, from the records: the buyer, the amount and how it was paid,
 * the unit or parking it pays for (else the opportunity's), and who recorded it. Null when the
 * payment is out of reach.
 */
async function paymentReceipt(paymentId: string) {
  const context = await requirePermission("billing.view");
  const [row] = await db
    .select({
      id: payments.id,
      number: paymentNumber,
      dealId: bills.dealId,
      billId: payments.billId,
      amount: payments.amount,
      paidOn: payments.paidOn,
      method: payments.method,
      classification: payments.classification,
      referenceNo: payments.referenceNo,
      bank: payments.bank,
      branch: payments.branch,
      createdAt: payments.createdAt,
      billItemId: payments.billItemId,
      lineUnitId: billItems.unitId,
      lineSlotId: billItems.parkingSlotId,
      houseImprovement: billItems.houseImprovement,
      lineMisc: billItems.miscellaneousFee,
      lineMiscOnBalance: billItems.miscOnBalance,
      dealUnitIds: deals.unitIds,
      dealSlotIds: deals.parkingSlotIds,
      recorderFirstName: users.firstName,
      recorderLastName: users.lastName,
      recorderRoles: userRoleNames(users.id),
      arTemplate: organizations.arTemplateStorageKey,
      loiTemplate: organizations.loiTemplateStorageKey,
    })
    .from(payments)
    .innerJoin(bills, eq(bills.id, payments.billId))
    .innerJoin(deals, eq(deals.id, bills.dealId))
    .innerJoin(organizations, eq(organizations.id, payments.organizationId))
    .leftJoin(billItems, eq(billItems.id, payments.billItemId))
    .leftJoin(users, eq(users.id, payments.recordedBy))
    .where(
      and(
        eq(payments.id, paymentId),
        eq(payments.organizationId, context.organizationId),
        isNull(payments.deletedAt),
        // A deleted opportunity's paperwork is gone, as on the AR list.
        isNull(deals.deletedAt),
      ),
    )
    .limit(1);
  if (!row || !(await canAccessResource(context, { type: "deal", id: row.dealId }))) return null;

  // The line's own unit or slot; a payment on no line covers the opportunity's.
  const lineOwn = row.lineUnitId || row.lineSlotId;
  const unitIds = lineOwn ? (row.lineUnitId ? [row.lineUnitId] : []) : (row.dealUnitIds ?? []);
  const slotIds = lineOwn ? (row.lineSlotId ? [row.lineSlotId] : []) : (row.dealSlotIds ?? []);
  const [[buyer], picked, slots, schedule, [before]] = await Promise.all([
    db
      .select({
        firstName: contacts.firstName,
        middleName: contacts.middleName,
        lastName: contacts.lastName,
      })
      .from(dealContacts)
      .innerJoin(contacts, eq(contacts.id, dealContacts.contactId))
      .where(eq(dealContacts.dealId, row.dealId))
      .orderBy(desc(dealContacts.isPrimary))
      .limit(1),
    unitIds.length
      ? db
          .select({
            code: units.identifier,
            type: unitTypes.name,
            floor: floors.label,
            tower: properties.title,
            development: developments.name,
            city: developments.city,
            province: developments.province,
          })
          .from(units)
          .innerJoin(properties, eq(properties.id, units.propertyId))
          .innerJoin(floors, eq(floors.id, units.floorId))
          .leftJoin(unitTypes, eq(unitTypes.id, units.unitTypeId))
          .leftJoin(developments, eq(developments.id, properties.developmentId))
          .where(
            and(inArray(units.id, unitIds), eq(properties.organizationId, context.organizationId)),
          )
          .orderBy(asc(units.identifier))
      : [],
    slotIds.length
      ? db
          .select({
            code: parkingSlots.identifier,
            tower: properties.title,
            development: developments.name,
            city: developments.city,
            province: developments.province,
          })
          .from(parkingSlots)
          .innerJoin(properties, eq(properties.id, parkingSlots.propertyId))
          .leftJoin(developments, eq(developments.id, properties.developmentId))
          .where(
            and(
              inArray(parkingSlots.id, slotIds),
              eq(properties.organizationId, context.organizationId),
            ),
          )
          .orderBy(asc(parkingSlots.identifier))
      : [],
    // The line's saved schedule, and what was paid on the line before this payment.
    row.billItemId
      ? db
          .select({
            label: billScheduleRows.label,
            dueOn: billScheduleRows.dueOn,
            amount: billScheduleRows.amount,
          })
          .from(billScheduleRows)
          .where(eq(billScheduleRows.billItemId, row.billItemId))
          .orderBy(asc(billScheduleRows.position))
      : [],
    row.billItemId
      ? db
          .select({ paid: sql<string>`coalesce(sum(${payments.amount}), 0)` })
          .from(payments)
          .where(
            and(
              eq(payments.billItemId, row.billItemId),
              isNull(payments.deletedAt),
              sql`(${payments.paidOn}, ${payments.createdAt}, ${payments.id}) < (${row.paidOn}, ${row.createdAt}, ${row.id})`,
            ),
          )
      : [{ paid: "0" }],
  ]);
  const place = picked[0] ?? slots[0];
  // Dated as the schedule row it pays (the reservation, Month 3, ...); else the day it was paid.
  const scheduled = rowPaidBy(schedule, toCents(before?.paid ?? "0") ?? 0);
  const buyerName = buyer ? formatContactName(buyer) : "";
  const input: ReceiptInput = {
    today: scheduled?.dueOn ?? row.paidOn,
    buyerName,
    amount: row.amount,
    method: row.method as (typeof paymentMethods)[number],
    bank: row.bank ?? "",
    branch: row.branch ?? "",
    referenceNo: row.referenceNo ?? "",
    paidOn: row.paidOn,
    classification: row.classification,
    houseImprovement: row.houseImprovement ?? false,
    development: place?.development
      ? { name: place.development, city: place.city, province: place.province }
      : null,
    tower: place?.tower ?? null,
    units: picked,
    parking: slots.map((slot) => slot.code),
    receivedBy: [row.recorderFirstName, row.recorderLastName].filter(Boolean).join(" "),
    receivedDesignation: row.recorderRoles ?? "",
  };
  const table = receiptSchedule({
    rows: schedule,
    misc: row.lineMisc ?? "0",
    miscOnBalance: row.lineMiscOnBalance ?? false,
    // Paid through this payment, so the AR shows the row it pays as PAID.
    paid: ((toCents(before?.paid ?? "0") ?? 0) / 100 + Number(row.amount)).toFixed(2),
  });
  return { row, input, buyerName, table };
}

/** The payments of the anchor's kind, day and method on its bill, which may share its AR. */
const madeWith = (row: {
  billId: string;
  classification: string;
  paidOn: string;
  method: string;
}) =>
  and(
    eq(payments.billId, row.billId),
    eq(payments.classification, row.classification),
    eq(payments.paidOn, row.paidOn),
    eq(payments.method, row.method),
    isNull(payments.deletedAt),
  );

/**
 * One AR for `paymentId` and, on the bill lines in `lineIds`, the payments of its kind made the
 * same day: found here from the anchor's own bill, never taken from the address.
 */
async function mergedReceipt(paymentId: string, lineIds: readonly string[]) {
  const anchor = await paymentReceipt(paymentId);
  if (!anchor) return null;
  const others =
    anchor.row.billItemId && lineIds.length
      ? await db
          .select({ id: payments.id })
          .from(payments)
          .where(
            and(
              madeWith(anchor.row),
              inArray(payments.billItemId, [...lineIds]),
              ne(payments.id, paymentId),
            ),
          )
          .orderBy(asc(payments.createdAt), asc(payments.id))
      : [];
  const merged = (await Promise.all(others.map(({ id }) => paymentReceipt(id)))).flatMap((found) =>
    found ? [found.input] : [],
  );
  const input = mergeReceiptInputs([anchor.input, ...merged]);
  return {
    row: anchor.row,
    fields: receiptFields(input),
    units: input.units,
    buyerName: anchor.buyerName,
    // shortcut: a merged AR shows the anchor line's computation only; merge the lines' rows if asked.
    table: anchor.table,
  };
}

/**
 * The bill lines whose payments can merge onto this payment's AR (its own first), for the
 * picker: lines with a payment of its kind on its paid date. Empty for a payment on no line.
 */
export async function getReceiptLines(paymentId: string) {
  const found = await paymentReceipt(paymentId);
  if (!found?.row.billItemId) return null;
  const lines = await db
    .selectDistinct({ id: billItems.id, label: billItems.unitLabel, position: billItems.position })
    .from(payments)
    .innerJoin(billItems, eq(billItems.id, payments.billItemId))
    .where(madeWith(found.row))
    .orderBy(asc(billItems.position));
  return {
    anchorLineId: found.row.billItemId,
    lines: lines.map(({ id, label }) => ({ id, label })),
  };
}

/** A payment's AR, merged with its kind's payments that day on `lineIds`, for the AR route. */
export async function getPaymentReceiptFile(paymentId: string, lineIds: readonly string[] = []) {
  const found = await mergedReceipt(paymentId, lineIds);
  if (!found?.row.arTemplate) return null;
  return {
    storageKey: found.row.arTemplate,
    fields: found.fields,
    table: found.table,
    fileName: `AR ${found.buyerName || "receipt"} ${found.row.paidOn}.docx`,
  };
}

/** A reservation payment's letter of intent, filled from its AR, for the LOI route. */
export async function getPaymentLoiFile(paymentId: string, lineIds: readonly string[] = []) {
  const found = await mergedReceipt(paymentId, lineIds);
  if (!found?.row.loiTemplate || found.row.classification !== "reservation") return null;
  return {
    storageKey: found.row.loiTemplate,
    fields: loiFields({
      method: found.row.method,
      referenceNo: found.fields.reference_no,
      receipt: { ...found.fields, bank: found.row.bank ?? "", branch: found.row.branch ?? "" },
      units: found.units,
    }),
    fileName: `LOI ${found.buyerName || "letter"}.docx`,
  };
}

/**
 * Paperwork's ARs: every payment in the viewer's access, newest first, with its AR number, buyer,
 * line and amount. The search matches the buyer, the AR no. or the line.
 */
export async function listPaymentReceipts(input: {
  search?: string;
  reservations?: boolean;
  /** Only the payments on this contact's opportunities. */
  contactId?: string;
}) {
  const context = await requirePermission("billing.view");
  const term = input.search?.trim();
  // "CRUZ, DANIEL": last name first, as the CRM lists people.
  const buyer = sql<string>`(select concat_ws(', ', c.last_name, c.first_name) from deal_contacts dc
    join contacts c on c.id = dc.contact_id
    where dc.deal_id = ${deals.id} order by dc.is_primary desc limit 1)`;
  const number = sql<string>`'AR-' || lpad(${paymentNumber}::text, 4, '0')`;
  return db
    .select({
      id: payments.id,
      number: paymentNumber,
      buyerName: buyer,
      dealId: deals.id,
      paidOn: payments.paidOn,
      amount: payments.amount,
      method: payments.method,
      classification: payments.classification,
      line: billItems.unitLabel,
      total: sql<number>`(count(*) over ())::int`,
    })
    .from(payments)
    .innerJoin(bills, eq(bills.id, payments.billId))
    .innerJoin(deals, eq(deals.id, bills.dealId))
    .leftJoin(billItems, eq(billItems.id, payments.billItemId))
    .where(
      and(
        eq(payments.organizationId, context.organizationId),
        isNull(payments.deletedAt),
        isNull(deals.deletedAt),
        hasOrganizationWideAccess(context) ? undefined : dealScopeCondition(context),
        input.reservations ? eq(payments.classification, "reservation") : undefined,
        input.contactId
          ? sql`exists (select 1 from deal_contacts dc where dc.deal_id = ${deals.id}
              and dc.contact_id = ${input.contactId})`
          : undefined,
        term
          ? sql`(${dealContactMatches(`%${term}%`)} or ${billItems.unitLabel} ilike ${`%${term}%`}
              or ${number} ilike ${`%${term}%`})`
          : undefined,
      ),
    )
    .orderBy(desc(payments.createdAt), desc(payments.id))
    .limit(50);
}
