import {
  type AnyPgColumn,
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

import { contacts } from "./contacts";
import { deals } from "./deals";
import { documents } from "./documents";
import { organizations, users } from "./organization";
import { developments, parkingSlots, properties, units } from "./properties";
import { createdAt, updatedAt } from "./shared";

/**
 * What a broker is billed for one opportunity. The unit columns hold the totals of its `billItems`
 * (labels joined), kept in step by saveBill so lists and balances need no join.
 */
export const bills = pgTable(
  "bills",
  {
    id: uuid().defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    dealId: uuid("deal_id")
      .notNull()
      .references(() => deals.id, { onDelete: "cascade" }),
    /** The billed broker, copied from the opportunity when the bill is saved. */
    brokerUserId: uuid("broker_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    // The lines' labels and prices summed, kept for lists and balances (columns keep their old names).
    itemsLabel: varchar("unit_label", { length: 220 }).notNull(),
    itemsTotal: numeric("unit_price", { precision: 18, scale: 2 }).notNull(),
    miscellaneousFee: numeric("miscellaneous_fee", { precision: 18, scale: 2 })
      .default("0")
      .notNull(),
    /** The lines' VAT summed, in pesos; added to the total. */
    vatAmount: numeric("vat_amount", { precision: 18, scale: 2 }).default("0").notNull(),
    /** Taken off the selling price before the miscellaneous fee is added. */
    reservationDiscount: numeric("reservation_discount", { precision: 18, scale: 2 })
      .default("0")
      .notNull(),
    notes: text(),
    applicantDetails: jsonb("applicant_details").$type<Record<string, string>>(),
    createdBy: uuid("created_by").references(() => users.id, {
      onDelete: "set null",
    }),
    updatedBy: uuid("updated_by").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt,
    updatedAt,
  },
  (t) => [
    unique().on(t.dealId),
    index("bills_org_broker_user_id_idx").on(t.organizationId, t.brokerUserId),
  ],
);

/** One unit on a bill: a lead buying two units has two lines on the opportunity's one bill. */
export const billItems = pgTable(
  "bill_items",
  {
    id: uuid().defaultRandom().primaryKey(),
    billId: uuid("bill_id")
      .notNull()
      .references(() => bills.id, { onDelete: "cascade" }),
    position: integer().default(0).notNull(),
    unitLabel: varchar("unit_label", { length: 220 }).notNull(),
    unitPrice: numeric("unit_price", { precision: 18, scale: 2 }).notNull(),
    miscellaneousFee: numeric("miscellaneous_fee", { precision: 18, scale: 2 })
      .default("0")
      .notNull(),
    /** VAT as a percent of the unit price; 0 means none. */
    vatRate: numeric("vat_rate", { precision: 5, scale: 2 }).default("0").notNull(),
    /** Its MCC paid all with the Balance, instead of spread over the monthly payments. */
    miscOnBalance: boolean("misc_on_balance").default(false).notNull(),
    /** This line's own quoted terms; null takes its share of the opportunity's. */
    reservationFee: numeric("reservation_fee", { precision: 18, scale: 2 }),
    monthlyAmortization: numeric("monthly_amortization", { precision: 18, scale: 2 }),
    /** The unit or slot this line bills; it keeps its billed price when the pick changes. */
    unitId: uuid("unit_id").references(() => units.id, { onDelete: "set null" }),
    parkingSlotId: uuid("parking_slot_id").references(() => parkingSlots.id, {
      onDelete: "set null",
    }),
    /** The House improvement sold with `unitId`, on a line of its own beside the unit's. */
    houseImprovement: boolean("house_improvement").default(false).notNull(),
    createdAt,
  },
  (t) => [
    index("bill_items_bill_id_idx").on(t.billId, t.position),
    index("bill_items_unit_id_idx").on(t.unitId),
    index("bill_items_parking_slot_id_idx").on(t.parkingSlotId),
  ],
);

export const payments = pgTable(
  "payments",
  {
    id: uuid().defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    // Restrict: a bill with recorded money cannot vanish with its payments.
    billId: uuid("bill_id")
      .notNull()
      .references(() => bills.id, { onDelete: "restrict" }),
    /** The unit or parking slot this pays for; null for payments from before, until assigned. */
    billItemId: uuid("bill_item_id").references(() => billItems.id, { onDelete: "set null" }),
    amount: numeric({ precision: 18, scale: 2 }).notNull(),
    paidOn: date("paid_on").notNull(),
    /** One of `paymentMethods` in the billing schema. */
    method: varchar({ length: 20 }).notNull(),
    /** One of `paymentClassifications`: a reservation unlocks Opportunity, the first monthly unlocks Won. */
    classification: varchar({ length: 20 }).default("downpayment").notNull(),
    referenceNo: varchar("reference_no", { length: 120 }),
    /** Printed on its AR for a bank transfer. */
    bank: varchar({ length: 120 }),
    branch: varchar({ length: 120 }),
    transactionSlipDocumentId: uuid("transaction_slip_document_id").references(() => documents.id, {
      onDelete: "set null",
    }),
    notes: text(),
    recordedBy: uuid("recorded_by").references(() => users.id, {
      onDelete: "set null",
    }),
    /** The AR this payment is a share of; its shares are voided together. */
    receiptId: uuid("receipt_id").references((): AnyPgColumn => acknowledgementReceipts.id, {
      onDelete: "set null",
    }),
    createdAt,
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    index("payments_bill_id_idx").on(t.billId),
    index("payments_receipt_id_idx").on(t.receiptId),
    index("payments_bill_item_id_idx").on(t.billItemId),
    index("payments_org_paid_on_idx").on(t.organizationId, t.paidOn),
  ],
);

/** A bill's payment schedule: what is due on which date, made from the quoted terms and edited by staff. */
export const billScheduleRows = pgTable(
  "bill_schedule_rows",
  {
    id: uuid().defaultRandom().primaryKey(),
    billId: uuid("bill_id")
      .notNull()
      .references(() => bills.id, { onDelete: "cascade" }),
    /** The unit or parking slot this schedules; null for a whole-bill schedule from before. */
    billItemId: uuid("bill_item_id").references(() => billItems.id, { onDelete: "cascade" }),
    position: integer().default(0).notNull(),
    label: varchar({ length: 60 }).notNull(),
    dueOn: date("due_on").notNull(),
    amount: numeric({ precision: 18, scale: 2 }).notNull(),
    createdAt,
  },
  (t) => [
    index("bill_schedule_rows_bill_id_idx").on(t.billId, t.position),
    index("bill_schedule_rows_bill_item_id_idx").on(t.billItemId),
  ],
);

/**
 * An acknowledgement receipt (AR) for money received from a contact, made from the company's AR
 * template. `fields` keeps what was filled in, so the AR downloads the same again.
 */
export const acknowledgementReceipts = pgTable(
  "acknowledgement_receipts",
  {
    id: uuid().defaultRandom().primaryKey(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    contactId: uuid("contact_id")
      .notNull()
      .references(() => contacts.id, { onDelete: "cascade" }),
    /** The contact's lead (or later opportunity) the AR was made for. */
    dealId: uuid("deal_id").references(() => deals.id, { onDelete: "set null" }),
    amount: numeric({ precision: 18, scale: 2 }).notNull(),
    paidOn: date("paid_on").notNull(),
    method: varchar({ length: 20 }).notNull(),
    /** One of `paymentClassifications`, as the payment it becomes. */
    classification: varchar({ length: 20 }).default("reservation").notNull(),
    referenceNo: varchar("reference_no", { length: 120 }),
    /** What it was for, so Move to Opportunity starts from these. */
    developmentId: uuid("development_id").references(() => developments.id, {
      onDelete: "set null",
    }),
    propertyId: uuid("property_id").references(() => properties.id, { onDelete: "set null" }),
    unitIds: uuid("unit_ids").array().default([]).notNull(),
    parkingSlotIds: uuid("parking_slot_ids").array().default([]).notNull(),
    /** Required for Online and Bank transfer, as with a payment; it moves to the payment. */
    transactionSlipDocumentId: uuid("transaction_slip_document_id").references(() => documents.id, {
      onDelete: "set null",
    }),
    notes: text(),
    /** The payment it became once the opportunity was billed; null until then. */
    paymentId: uuid("payment_id").references(() => payments.id, { onDelete: "set null" }),
    /** Voided by billing: it no longer waits to be recorded. */
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    fields: jsonb().$type<Record<string, string>>().notNull(),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt,
  },
  (t) => [
    index("acknowledgement_receipts_contact_id_idx").on(t.contactId),
    index("acknowledgement_receipts_deal_id_idx").on(t.dealId),
  ],
);
