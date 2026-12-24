import "server-only";
import {
  and,
  asc,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  isNull,
  lte,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { nameMatches } from "@/lib/utils/name-search";
import { z } from "zod";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { paymentClassifications } from "../schemas/billing.schema";
import {
  billItems,
  billScheduleRows,
  acknowledgementReceipts,
  bills,
  contacts,
  dealContacts,
  deals,
  developments,
  documents,
  floors,
  payments,
  pipelineStages,
  properties,
  parkingSlots,
  unitTypes,
  units,
  users,
} from "@/db/schema";
import { AuthorizationError, requireAuthorizationContext } from "@/lib/permissions/authorization";
import {
  canManageBilling,
  canViewBilling,
  type AuthorizationContext,
} from "@/lib/permissions/policy";
import { dealScopeCondition } from "@/lib/permissions/scope";
import { manilaDate, manilaToday } from "@/lib/utils/manila-time";
import { defaultSchedule, withUnitBalanceDate } from "../lib/payment-schedule";
import {
  lineTotals,
  missingHouseImprovement,
  shareAmount,
  shareSchedule,
  withTypeRates,
} from "../lib/bill-lines";
import { defaultVatRate } from "../lib/vat";
import { toAmount, toCents } from "@/lib/utils/money";
import { leadNotArchived } from "@/features/deals/lib/lead-not-archived";
import { isContactsFirstDeal } from "@/features/deals/lib/first-deal";
import { billApplicantSchema } from "../schemas/bill-applicant.schema";
import { suggestedParkingPrices, suggestedUnitPrices } from "../lib/suggested-prices";
import { isParkingLine } from "../lib/parking-lines";
import {
  billPaid,
  billTotal,
  dealMonthlyAmortization,
  dealReservationFee,
  parkingReservationFee,
  parkingMonthlyAmortization,
} from "../lib/deal-payment";

export const billStatuses = ["unbilled", "unpaid", "partial", "paid"] as const;
export type BillStatus = (typeof billStatuses)[number];

const brokerUser = alias(users, "broker_user");

const total = billTotal;
const paid = billPaid();

const statusCondition: Record<BillStatus, SQL> = {
  unbilled: sql`${bills.id} is null`,
  unpaid: sql`${bills.id} is not null and ${paid} = 0`,
  partial: sql`${bills.id} is not null and ${paid} > 0 and ${paid} < ${total}`,
  paid: sql`${bills.id} is not null and ${paid} >= ${total}`,
};

const statusOf = sql<BillStatus>`case
  when ${bills.id} is null then 'unbilled'
  when ${paid} = 0 then 'unpaid'
  when ${paid} < ${total} then 'partial'
  else 'paid' end`;

async function billingContext() {
  const context = await requireAuthorizationContext();
  if (!canViewBilling(context)) throw new AuthorizationError();
  return context;
}

/** The opportunities in the user's data access. */
function dealScope(context: AuthorizationContext) {
  return and(
    eq(deals.organizationId, context.organizationId),
    isNull(deals.deletedAt),
    dealScopeCondition(context),
    leadNotArchived,
    // Billing starts at Opportunity; a deal still in Leads has nothing to bill.
    sql`${deals.stageId} not in (select ${pipelineStages.id} from ${pipelineStages} where ${pipelineStages.slug} = 'leads')`,
  );
}

/** Each opportunity once, labelled with its primary contact (the lead). */
const dealRows = () =>
  db
    .select({
      dealId: deals.id,
      dealCode: deals.dealCode,
      title: deals.title,
      amount: deals.amount,
      parkingSlotCount: deals.parkingSlotCount,
      parkingAmount: deals.parkingAmount,
      houseImprovementAmount: deals.houseImprovementAmount,
      parkingSlotIds: deals.parkingSlotIds,
      // The same amounts the payment gates need, summed over the deal's units.
      reservationFee: dealReservationFee,
      // The parking part, as quoted, else today's slot fees.
      parkingReservationFee: sql<
        string | null
      >`coalesce(${deals.parkingReservationFee}, ${parkingReservationFee})`,
      monthlyAmortization: dealMonthlyAmortization,
      parkingMonthlyAmortization: sql<
        string | null
      >`coalesce(${deals.parkingMonthlyAmortization}, ${parkingMonthlyAmortization})`,
      stageName: pipelineStages.name,
      dealStatus: deals.status,
      contactId: contacts.id,
      contactCode: contacts.contactCode,
      firstName: contacts.firstName,
      lastName: contacts.lastName,
      addressLine1: contacts.currentAddressLine1,
      barangay: contacts.currentBarangay,
      city: contacts.currentCity,
      province: contacts.currentProvince,
      propertyTitle: properties.title,
      developmentName: developments.name,
      unitCode: units.identifier,
      dealUnitIds: deals.unitIds,
      preferredUnitIds: contacts.preferredUnitIds,
      firstDeal: isContactsFirstDeal,
      brokerFirstName: brokerUser.firstName,
      brokerLastName: brokerUser.lastName,
      billId: bills.id,
      unitLabel: bills.itemsLabel,
      unitPrice: bills.itemsTotal,
      miscellaneousFee: bills.miscellaneousFee,
      reservationDiscount: bills.reservationDiscount,
      notes: bills.notes,
      total: sql<string | null>`case when ${bills.id} is null then null else ${total} end`,
      paid,
      status: statusOf.as("billing_status"),
      fullCount: sql<number>`(count(*) over ())::int`,
    })
    .from(deals)
    .innerJoin(pipelineStages, eq(deals.stageId, pipelineStages.id))
    .leftJoin(bills, eq(bills.dealId, deals.id))
    .leftJoin(
      dealContacts,
      and(eq(dealContacts.dealId, deals.id), eq(dealContacts.isPrimary, true)),
    )
    .leftJoin(contacts, eq(dealContacts.contactId, contacts.id))
    .leftJoin(properties, eq(deals.propertyId, properties.id))
    .leftJoin(developments, eq(deals.developmentId, developments.id))
    .leftJoin(units, eq(units.id, sql`${deals.unitIds}[1]`))
    .leftJoin(brokerUser, eq(deals.brokerUserId, brokerUser.id));

type DealRow = Awaited<ReturnType<typeof dealRows>>[number];
export type BillLine = {
  /** The saved line's id; suggested lines have none yet. */
  id?: string;
  unitLabel: string;
  unitPrice: string;
  miscellaneousFee: string;
  /** VAT as a percent of the unit price; missing on suggested lines, which start at 0. */
  vatRate?: string;
  /** The unit or slot the line bills, carried through the form so its price stays with it. */
  unitId?: string | null;
  parkingSlotId?: string | null;
  /** A parking slot, or a unit on a floor named Parking: billed apart from the units. */
  parking?: boolean;
  /** The House improvement sold with `unitId`, on its own line beside the unit's. */
  houseImprovement?: boolean;
  /** Its MCC paid with the Balance (set in Edit schedule); saved lines only. */
  miscOnBalance?: boolean;
  /** The unit's type, e.g. 2BR; shown, never saved. */
  unitType?: string | null;
  /** Its own reservation fee and monthly amortization; null takes its share of the quoted terms. */
  reservationFee?: string | null;
  monthlyAmortization?: string | null;
};

/**
 * Each opportunity's bill lines: the saved ones once billed, otherwise one suggested line per unit
 * (the opportunity's unit plus every unit the lead picked) and per parking slot, at their own prices.
 */
async function billLinesFor(
  organizationId: string,
  rows: DealRow[],
): Promise<Map<string, BillLine[]>> {
  const billIds = rows.flatMap((row) => (row.billId ? [row.billId] : []));
  const unitIds = [
    ...new Set(
      rows.flatMap((row) =>
        row.billId
          ? []
          : [
              ...(row.dealUnitIds?.length
                ? row.dealUnitIds
                : row.firstDeal
                  ? (row.preferredUnitIds ?? [])
                  : []),
            ].filter((id): id is string => Boolean(id)),
      ),
    ),
  ];
  const slotIds = [
    ...new Set(rows.flatMap((row) => (row.billId ? [] : (row.parkingSlotIds ?? [])))),
  ];
  const [itemRows, unitRows, slotRows] = await Promise.all([
    billIds.length
      ? db
          .select({
            billId: billItems.billId,
            id: billItems.id,
            unitLabel: billItems.unitLabel,
            unitPrice: billItems.unitPrice,
            miscellaneousFee: billItems.miscellaneousFee,
            vatRate: billItems.vatRate,
            miscOnBalance: billItems.miscOnBalance,
            unitId: billItems.unitId,
            parkingSlotId: billItems.parkingSlotId,
            houseImprovement: billItems.houseImprovement,
            reservationFee: billItems.reservationFee,
            monthlyAmortization: billItems.monthlyAmortization,
          })
          .from(billItems)
          .where(inArray(billItems.billId, billIds))
          .orderBy(asc(billItems.position))
      : [],
    unitIds.length
      ? db
          .select({
            id: units.id,
            code: units.identifier,
            floorLabel: floors.label,
            typeName: unitTypes.name,
            propertyTitle: properties.title,
            developmentName: developments.name,
            price: sql<string | null>`coalesce(${units.price}, ${unitTypes.price})`,
            reservationFee: unitTypes.reservationFee,
            monthlyAmortization: unitTypes.monthlyAmortization,
            hiPrice: unitTypes.houseImprovementPrice,
            hiReservationFee: unitTypes.houseImprovementReservationFee,
            hiMonthlyAmortization: unitTypes.houseImprovementMonthlyAmortization,
            vatRate: unitTypes.vatRate,
            miscellaneousFee: unitTypes.miscellaneousFee,
            hiVatRate: unitTypes.houseImprovementVatRate,
            hiMiscellaneousFee: unitTypes.houseImprovementMiscellaneousFee,
          })
          .from(units)
          .innerJoin(properties, eq(units.propertyId, properties.id))
          .innerJoin(floors, eq(units.floorId, floors.id))
          .leftJoin(unitTypes, eq(units.unitTypeId, unitTypes.id))
          .leftJoin(developments, eq(properties.developmentId, developments.id))
          .where(and(inArray(units.id, unitIds), eq(properties.organizationId, organizationId)))
      : [],
    slotIds.length
      ? db
          .select({
            id: parkingSlots.id,
            code: parkingSlots.identifier,
            price: parkingSlots.price,
            reservationFee: parkingSlots.reservationFee,
            monthlyAmortization: parkingSlots.monthlyAmortization,
            parkingTypeId: parkingSlots.parkingTypeId,
            parkingTypes: properties.parkingTypes,
          })
          .from(parkingSlots)
          .innerJoin(properties, eq(parkingSlots.propertyId, properties.id))
          .where(
            and(inArray(parkingSlots.id, slotIds), eq(properties.organizationId, organizationId)),
          )
      : [],
  ]);
  const slotById = new Map(slotRows.map((slot) => [slot.id, slot]));
  const unitById = new Map(unitRows.map((unit) => [unit.id, unit]));
  // The floor each billed unit is on, to tell units on a Parking floor apart.
  const savedUnitIds = [...new Set(itemRows.flatMap((item) => (item.unitId ? [item.unitId] : [])))];
  const unitInfo = new Map([
    ...unitRows.map((unit) => [unit.id, unit] as const),
    ...(savedUnitIds.length
      ? await db
          .select({ id: units.id, floorLabel: floors.label, typeName: unitTypes.name })
          .from(units)
          .innerJoin(floors, eq(units.floorId, floors.id))
          .leftJoin(unitTypes, eq(units.unitTypeId, unitTypes.id))
          .where(inArray(units.id, savedUnitIds))
      : []
    ).map((unit) => [unit.id, unit] as const),
  ]);
  const parkingLine = (line: BillLine): BillLine => {
    const unit = line.unitId ? unitInfo.get(line.unitId) : undefined;
    const parking = isParkingLine({ ...line, floor: unit?.floorLabel ?? null });
    return { ...line, parking, unitType: parking ? null : (unit?.typeName ?? null) };
  };

  return new Map(
    rows.map((row) => {
      if (row.billId) {
        const saved = itemRows.filter((item) => item.billId === row.billId);
        // Bills saved before lines existed (schema pushed, not migrated) keep their one line on the bill.
        return [
          row.dealId,
          saved.length
            ? saved.map(parkingLine)
            : [
                {
                  unitLabel: row.unitLabel ?? "",
                  unitPrice: row.unitPrice ?? "0",
                  miscellaneousFee: row.miscellaneousFee ?? "0",
                },
              ],
        ];
      }
      const picked = [
        ...new Set([
          ...(row.dealUnitIds?.length
            ? row.dealUnitIds
            : row.firstDeal
              ? (row.preferredUnitIds ?? [])
              : []),
        ]),
      ].flatMap((id) => {
        const unit = id ? unitById.get(id) : undefined;
        return unit ? [unit] : [];
      });
      const prices = suggestedUnitPrices(
        picked.map((unit) => unit.price),
        row,
      );
      const suggested: BillLine[] = picked.flatMap((unit, index) => {
        const label = [`Unit ${unit.code}`, unit.propertyTitle, unit.developmentName]
          .filter(Boolean)
          .join(" · ");
        const own: BillLine = withTypeRates(
          {
            unitId: unit.id,
            unitLabel: label,
            unitPrice: prices[index] ?? "",
            miscellaneousFee: "",
            reservationFee: unit.reservationFee,
            monthlyAmortization: unit.monthlyAmortization,
          },
          unit,
        );
        // Its type's House improvement is billed on a line of its own, with its own fees.
        return Number(unit.hiPrice) > 0
          ? [
              own,
              withTypeRates(
                {
                  unitId: unit.id,
                  houseImprovement: true,
                  unitLabel: `House improvement · ${label}`,
                  unitPrice: String(unit.hiPrice),
                  miscellaneousFee: "",
                  reservationFee: unit.hiReservationFee,
                  monthlyAmortization: unit.hiMonthlyAmortization,
                },
                { vatRate: unit.hiVatRate, miscellaneousFee: unit.hiMiscellaneousFee },
              ),
            ]
          : [own];
      });
      // One line per parking slot, named by its identifier, at the price quoted for it.
      const slots = (row.parkingSlotIds ?? [])
        .flatMap((id) => slotById.get(id) ?? [])
        .sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }));
      const slotPrices = suggestedParkingPrices(
        slots.map((slot) => slot.price),
        row.parkingAmount,
      );
      slots.forEach((slot, index) => {
        // Its parking type's VAT and miscellaneous fee, like a unit type's.
        const type = slot.parkingTypes.find((each) => each.id === slot.parkingTypeId);
        suggested.push(
          withTypeRates(
            {
              parkingSlotId: slot.id,
              unitLabel: [`Parking ${slot.code}`, row.propertyTitle].filter(Boolean).join(" · "),
              unitPrice: slotPrices[index] ?? "",
              miscellaneousFee: "",
              reservationFee: slot.reservationFee,
              monthlyAmortization: slot.monthlyAmortization,
            },
            { vatRate: type?.vatRate ?? null, miscellaneousFee: type?.miscellaneousFee ?? null },
          ),
        );
      });
      // Opportunities from before slots were listed have a parking amount and a count but no slots;
      // the stored count is read only here.
      if (!slots.length && Number(row.parkingAmount) > 0)
        suggested.push({
          unitLabel: [
            row.parkingSlotCount
              ? `Parking (${row.parkingSlotCount} ${row.parkingSlotCount === 1 ? "slot" : "slots"})`
              : "Parking",
            row.propertyTitle,
          ]
            .filter(Boolean)
            .join(" · "),
          unitPrice: row.parkingAmount!,
          miscellaneousFee: "",
        });
      return [
        row.dealId,
        suggested.length
          ? suggested
              .map(parkingLine)
              // The unit type's VAT when it has one, else the usual default.
              .map((line) => ({ ...line, vatRate: line.vatRate ?? defaultVatRate(line) }))
          : [
              {
                unitLabel:
                  [row.propertyTitle, row.developmentName].filter(Boolean).join(" · ") || row.title,
                // No units: the opportunity's amount if it has one; never the old asking price.
                unitPrice: row.amount ?? "",
                miscellaneousFee: "",
              },
            ],
      ];
    }),
  );
}

export async function listBilling(input: {
  page: number;
  pageSize: number;
  search?: string;
  status?: BillStatus;
}) {
  const context = await billingContext();
  const base = dealScope(context);
  const term = input.search ? `%${input.search}%` : null;
  const matchingWhere = and(
    base,
    term
      ? or(
          nameMatches(contacts.firstName, contacts.lastName, term),
          ilike(contacts.contactCode, term),
          ilike(deals.dealCode, term),
          ilike(deals.title, term),
          ilike(properties.title, term),
          ilike(units.identifier, term),
          ilike(developments.name, term),
          ilike(bills.itemsLabel, term),
          nameMatches(brokerUser.firstName, brokerUser.lastName, term),
        )
      : undefined,
  );

  const matchingBills = dealRows().where(matchingWhere).as("matching_bills");
  const [rows, [summary], [counts]] = await Promise.all([
    dealRows()
      .where(and(matchingWhere, input.status ? statusCondition[input.status] : undefined))
      // Unbilled and unpaid first, then the most recently changed.
      .orderBy(
        sql`case ${statusOf} when 'unbilled' then 0 when 'unpaid' then 1 when 'partial' then 2 else 3 end`,
        desc(deals.updatedAt),
      )
      .limit(input.pageSize)
      .offset((input.page - 1) * input.pageSize),
    db
      .select({
        unbilled: sql<number>`count(*) filter (where ${bills.id} is null)::int`,
        billed: sql<number>`count(${bills.id})::int`,
        // Billed opportunities no longer selling (lost or cancelled), shown apart.
        billedInactive: sql<number>`(count(${bills.id}) filter (where ${deals.status} in ('lost', 'cancelled')))::int`,
        // The units, House improvements and parking slots on those bills.
        billedLines: sql<number>`coalesce(sum((select count(*) from "bill_items" where "bill_items"."bill_id" = ${bills.id})), 0)::int`,
        billedAmount: sql<string>`coalesce(sum(${total}), 0)`,
        collected: sql<string>`coalesce(sum(${paid}) filter (where ${bills.id} is not null), 0)`,
      })
      .from(deals)
      .leftJoin(bills, eq(bills.dealId, deals.id))
      .where(base),
    db
      .select({
        all: sql<number>`count(*)::int`,
        unbilled: sql<number>`count(*) filter (where ${matchingBills.status} = 'unbilled')::int`,
        unpaid: sql<number>`count(*) filter (where ${matchingBills.status} = 'unpaid')::int`,
        partial: sql<number>`count(*) filter (where ${matchingBills.status} = 'partial')::int`,
        paid: sql<number>`count(*) filter (where ${matchingBills.status} = 'paid')::int`,
      })
      .from(matchingBills),
  ]);

  return {
    rows,
    total: counts[input.status ?? "all"],
    counts,
    summary: summary ?? {
      unbilled: 0,
      billed: 0,
      billedInactive: 0,
      billedLines: 0,
      billedAmount: "0",
      collected: "0",
    },
    canManage: canManageBilling(context),
  };
}

type ScheduleRow = { billItemId: string | null; label: string; dueOn: string; amount: string };
type SectionPayment = {
  billItemId: string | null;
  amount: string;
  paidOn: string;
  classification: string;
};

/**
 * A bill's lines with their terms, and each line's section: its schedule (saved, else made from
 * the quoted terms counted from the reservation), payments and balance. Shared by the bill page
 * and the export, so both read a bill the same way.
 */
function billSections(
  row: DealRow,
  listed: BillLine[],
  savedSchedule: readonly ScheduleRow[],
  paymentRows: readonly SectionPayment[],
) {
  // Until staff save one, the schedule is made from the quoted terms, counted from the reservation.
  const startOn =
    paymentRows.find((payment) => payment.classification === "reservation")?.paidOn ??
    paymentRows[0]?.paidOn ??
    manilaToday();
  const asRow = (scheduled: (typeof savedSchedule)[number]) => ({
    label: scheduled.label,
    dueOn: scheduled.dueOn,
    amount: scheduled.amount,
  });
  // A whole-bill schedule saved before each line had its own: each line's part of it.
  const shared = savedSchedule.filter((scheduled) => !scheduled.billItemId).map(asRow);
  const parts = lineTotals(listed, row.reservationDiscount);
  const totals = parts.map((line) => line.total);
  const whole = totals.reduce((sum, total) => sum + total, 0);
  // Each line's terms as they apply: its own, else its share of the quoted ones. Edit bill shows
  // them filled in, so saving keeps them as the line's own.
  const billLines = listed.map((line, index) => ({
    ...line,
    // A House improvement has its own terms (else 0); the quote's are the units' and parking's.
    reservationFee:
      line.reservationFee ??
      (line.houseImprovement ? null : shareAmount(row.reservationFee, totals[index], whole)),
    monthlyAmortization:
      line.monthlyAmortization ??
      (line.houseImprovement ? null : shareAmount(row.monthlyAmortization, totals[index], whole)),
  }));
  // Each unit and parking slot is billed on its own: its schedule, payments and balance.
  const lineSections = billLines.flatMap((line, index) => {
    if (!line.id) return [];
    const total = totals[index];
    const { reservationFee = null, monthlyAmortization = null } = line;
    const suggested = shared.length
      ? shareSchedule(shared, total, whole)
      : defaultSchedule({
          total: toAmount(total / 100),
          reservationFee,
          monthlyAmortization,
          startOn,
        });
    const own = savedSchedule.filter((scheduled) => scheduled.billItemId === line.id).map(asRow);
    const paid = paymentRows
      .filter((payment) => payment.billItemId === line.id)
      .reduce((sum, payment) => sum + toCents(payment.amount), 0);
    return [
      {
        id: line.id,
        label: line.unitLabel,
        parking: Boolean(line.parking),
        total: toAmount(total / 100),
        paid: toAmount(paid / 100),
        /** Its share of the bill's discount and of the quoted fees. */
        discount: toAmount(parts[index].discount / 100),
        /** Its miscellaneous charges (MCC), spread over its payments after the reservation. */
        misc: toAmount(parts[index].misc / 100),
        miscOnBalance: Boolean(line.miscOnBalance),
        reservationFee,
        monthlyAmortization,
        schedule: own.length ? own : suggested,
        suggested,
        saved: own.length > 0,
      },
    ];
  });
  // A House improvement with no monthly payments pays its Balance with its unit's Balance, not a
  // month after the reservation; a schedule staff saved is kept as they set it.
  const lineOf = new Map(billLines.map((line) => [line.id, line]));
  const sections = lineSections.map((section) => {
    const line = lineOf.get(section.id);
    if (!line?.houseImprovement || !line.unitId) return section;
    const unit = lineSections.find((other) => {
      const otherLine = lineOf.get(other.id);
      return (
        otherLine !== undefined &&
        otherLine.unitId === line.unitId &&
        !otherLine.houseImprovement &&
        !otherLine.parking
      );
    });
    if (!unit) return section;
    const suggested = withUnitBalanceDate(section.suggested, unit.schedule);
    return { ...section, suggested, schedule: section.saved ? section.schedule : suggested };
  });
  return { billLines, sections };
}

/** One opportunity's billing information and payment history; null when out of scope. */
export async function getDealBilling(dealId: string) {
  const context = await billingContext();
  const [row] = await dealRows()
    .where(and(dealScope(context), eq(deals.id, dealId)))
    .limit(1);
  if (!row) return null;

  const [contactRows, savedRows] = await Promise.all([
    row.contactId
      ? db
          .select({
            firstName: contacts.firstName,
            middleName: contacts.middleName,
            lastName: contacts.lastName,
            birthDate: contacts.birthDate,
            gender: contacts.gender,
            civilStatus: contacts.civilStatus,
            citizenship: contacts.citizenship,
            tinNumber: contacts.tinNumber,
            landline: contacts.landline,
            prcLicenseNumber: contacts.prcLicenseNumber,
            email: contacts.email,
            mobile: contacts.mobilePhone1,
            address: contacts.currentAddressLine1,
            barangay: contacts.currentBarangay,
            city: contacts.currentCity,
            province: contacts.currentProvince,
            postalCode: contacts.currentPostalCode,
            country: contacts.currentCountry,
          })
          .from(contacts)
          .where(
            and(
              eq(contacts.id, row.contactId),
              eq(contacts.organizationId, context.organizationId),
              isNull(contacts.deletedAt),
            ),
          )
          .limit(1)
      : [],
    row.billId
      ? db
          .select({ applicantDetails: bills.applicantDetails, createdAt: bills.createdAt })
          .from(bills)
          .where(and(eq(bills.id, row.billId), eq(bills.organizationId, context.organizationId)))
          .limit(1)
      : [],
  ]);
  const contact = contactRows[0];
  const applicantDetails = savedRows[0]?.applicantDetails
    ? billApplicantSchema.parse(savedRows[0].applicantDetails)
    : {
        ...billApplicantSchema.parse({}),
        firstName: contact?.firstName ?? "",
        middleName: contact?.middleName ?? "",
        lastName: contact?.lastName ?? "",
        birthDate: contact?.birthDate ?? "",
        gender: contact?.gender ?? "",
        civilStatus: contact?.civilStatus ?? "",
        citizenship: contact?.citizenship ?? "",
        tinNumber: contact?.tinNumber ?? "",
        landline: contact?.landline ?? "",
        prcLicenseNumber: contact?.prcLicenseNumber ?? "",
        emailAddress: contact?.email ?? "",
        mobileNumber: contact?.mobile ?? "",
        completeAddress: [
          contact?.address,
          contact?.barangay,
          contact?.city,
          contact?.province,
          contact?.postalCode,
          contact?.country,
        ]
          .filter(Boolean)
          .join(", "),
      };

  // Started here and run together with the lines, the schedule and the waiting ARs below.
  const paymentQuery = row.billId
    ? db
        .select({
          id: payments.id,
          billItemId: payments.billItemId,
          amount: payments.amount,
          paidOn: payments.paidOn,
          method: payments.method,
          classification: payments.classification,
          referenceNo: payments.referenceNo,
          transactionSlipDocumentId: payments.transactionSlipDocumentId,
          notes: payments.notes,
          recordedByFirstName: users.firstName,
          recordedByLastName: users.lastName,
        })
        .from(payments)
        .leftJoin(users, eq(payments.recordedBy, users.id))
        .where(and(eq(payments.billId, row.billId), isNull(payments.deletedAt)))
        .orderBy(asc(payments.paidOn), asc(payments.createdAt))
    : [];

  // ARs not yet recorded as payments: Record from AR turns each into one.
  const waitingQuery = db
    .select({
      id: acknowledgementReceipts.id,
      amount: acknowledgementReceipts.amount,
      paidOn: acknowledgementReceipts.paidOn,
      method: acknowledgementReceipts.method,
    })
    .from(acknowledgementReceipts)
    .where(
      and(
        eq(acknowledgementReceipts.dealId, row.dealId),
        eq(acknowledgementReceipts.organizationId, context.organizationId),
        isNull(acknowledgementReceipts.paymentId),
        isNull(acknowledgementReceipts.voidedAt),
      ),
    )
    .orderBy(asc(acknowledgementReceipts.createdAt))
    .limit(20);
  const [lines, savedSchedule, paymentRows, waitingReceipts] = await Promise.all([
    billLinesFor(context.organizationId, [row]),
    row.billId
      ? db
          .select({
            billItemId: billScheduleRows.billItemId,
            label: billScheduleRows.label,
            dueOn: billScheduleRows.dueOn,
            amount: billScheduleRows.amount,
          })
          .from(billScheduleRows)
          .where(eq(billScheduleRows.billId, row.billId))
          .orderBy(asc(billScheduleRows.position))
      : [],
    paymentQuery,
    waitingQuery,
  ]);
  const { billLines, sections } = billSections(
    row,
    lines.get(row.dealId) ?? [],
    savedSchedule,
    paymentRows,
  );
  // A bill made before its units' types had a House improvement can add those lines.
  const billedUnitIds = [
    ...new Set(billLines.flatMap((line) => (row.billId && line.unitId ? [line.unitId] : []))),
  ];
  const typeRows = billedUnitIds.length
    ? await db
        .select({
          unitId: units.id,
          price: unitTypes.houseImprovementPrice,
          reservationFee: unitTypes.houseImprovementReservationFee,
          monthlyAmortization: unitTypes.houseImprovementMonthlyAmortization,
          vatRate: unitTypes.houseImprovementVatRate,
          miscellaneousFee: unitTypes.houseImprovementMiscellaneousFee,
        })
        .from(units)
        .innerJoin(properties, eq(units.propertyId, properties.id))
        .innerJoin(unitTypes, eq(units.unitTypeId, unitTypes.id))
        .where(
          and(
            inArray(units.id, billedUnitIds),
            eq(properties.organizationId, context.organizationId),
          ),
        )
    : [];
  const improvementTypes = Object.fromEntries(
    typeRows.flatMap((type) =>
      type.price && Number(type.price) > 0 ? [[type.unitId, { ...type, price: type.price }]] : [],
    ),
  );
  return {
    ...row,
    lines: billLines,
    waitingReceipts,
    /** House improvement lines the saved bill could add, for Edit bill. */
    houseImprovementToAdd: missingHouseImprovement(billLines, improvementTypes),
    sections,
    payments: paymentRows,
    canManage: canManageBilling(context),
    applicantDetails,
    applicantAsOf: manilaDate(savedRows[0]?.createdAt ?? new Date()),
  };
}

/**
 * Many opportunities' bills at once, for the export: the same sections and payments as the bill
 * page, read in a few queries however many bills there are. Only those in the user's scope.
 */
export async function getDealsBilling(dealIds: readonly string[]) {
  const context = await billingContext();
  if (!dealIds.length) return [];
  const rows = await dealRows().where(and(dealScope(context), inArray(deals.id, [...dealIds])));
  const billIds = rows.flatMap((row) => (row.billId ? [row.billId] : []));
  const [lines, scheduleRows, paymentRows] = await Promise.all([
    billLinesFor(context.organizationId, rows),
    billIds.length
      ? db
          .select({
            billId: billScheduleRows.billId,
            billItemId: billScheduleRows.billItemId,
            label: billScheduleRows.label,
            dueOn: billScheduleRows.dueOn,
            amount: billScheduleRows.amount,
          })
          .from(billScheduleRows)
          .where(inArray(billScheduleRows.billId, billIds))
          .orderBy(asc(billScheduleRows.position))
      : [],
    billIds.length
      ? db
          .select({
            billId: payments.billId,
            billItemId: payments.billItemId,
            amount: payments.amount,
            paidOn: payments.paidOn,
            classification: payments.classification,
          })
          .from(payments)
          .where(and(inArray(payments.billId, billIds), isNull(payments.deletedAt)))
          .orderBy(asc(payments.paidOn), asc(payments.createdAt))
      : [],
  ]);
  const scheduleOf = Map.groupBy(scheduleRows, (scheduled) => scheduled.billId);
  const paymentsOf = Map.groupBy(paymentRows, (payment) => payment.billId);
  return rows.map((row) => {
    const own = row.billId ? (paymentsOf.get(row.billId) ?? []) : [];
    const { billLines, sections } = billSections(
      row,
      lines.get(row.dealId) ?? [],
      row.billId ? (scheduleOf.get(row.billId) ?? []) : [],
      own,
    );
    return { ...row, lines: billLines, sections, payments: own };
  });
}

/** Deals whose bills and payments the user reaches through their data access. */
function dealInDataScope(context: AuthorizationContext) {
  return dealScopeCondition(context);
}

async function paymentsContext() {
  const context = await requireAuthorizationContext();
  if (!canManageBilling(context)) throw new AuthorizationError();
  return context;
}

/** Payment evidence follows billing access and the opportunity's data scope. */
export async function getPaymentSlip(id: string) {
  const context = await requireAuthorizationContext();
  if (!canViewBilling(context) && !canManageBilling(context)) throw new AuthorizationError();
  const [record] = await db
    .select({
      name: documents.name,
      storageKey: documents.storageKey,
      mimeType: documents.mimeType,
    })
    .from(payments)
    .innerJoin(bills, eq(payments.billId, bills.id))
    .innerJoin(deals, eq(bills.dealId, deals.id))
    .innerJoin(documents, eq(payments.transactionSlipDocumentId, documents.id))
    .where(
      and(
        eq(payments.id, id),
        eq(payments.organizationId, context.organizationId),
        eq(documents.organizationId, context.organizationId),
        eq(documents.dealId, deals.id),
        isNull(payments.deletedAt),
        dealInDataScope(context),
      ),
    )
    .limit(1);
  return record ?? null;
}

/** Recorded payments on the opportunities in the user's data access, newest first. Reading them needs View billing. */
export async function listPayments(input: {
  page: number;
  pageSize: number;
  search?: string;
  /** Paid on or after / on or before these days (yyyy-MM-dd); anything else is ignored. */
  paidFrom?: string;
  paidTo?: string;
  /** Only payments of this type (reservation, monthly, full_payment); anything else is ignored. */
  type?: string;
}) {
  const context = await requireAuthorizationContext();
  if (!canViewBilling(context)) throw new AuthorizationError();
  const base = and(
    eq(payments.organizationId, context.organizationId),
    isNull(payments.deletedAt),
    dealInDataScope(context),
  );
  const term = input.search ? `%${input.search}%` : null;
  const day = (value?: string) => (value && z.iso.date().safeParse(value).success ? value : null);
  const paidFrom = day(input.paidFrom);
  const paidTo = day(input.paidTo);
  const type = paymentClassifications.find((value) => value === input.type);
  const where = and(
    base,
    type ? eq(payments.classification, type) : undefined,
    paidFrom ? gte(payments.paidOn, paidFrom) : undefined,
    paidTo ? lte(payments.paidOn, paidTo) : undefined,
    term
      ? or(
          ilike(payments.referenceNo, term),
          ilike(deals.dealCode, term),
          ilike(bills.itemsLabel, term),
          nameMatches(contacts.firstName, contacts.lastName, term),
          nameMatches(brokerUser.firstName, brokerUser.lastName, term),
        )
      : undefined,
  );
  const [rows, [summary]] = await Promise.all([
    db
      .select({
        id: payments.id,
        amount: payments.amount,
        paidOn: payments.paidOn,
        method: payments.method,
        classification: payments.classification,
        referenceNo: payments.referenceNo,
        dealId: deals.id,
        dealCode: deals.dealCode,
        // The payment's own line; payments from before lines were billed apart show the bill's.
        unitLabel: sql<string>`coalesce(${billItems.unitLabel}, ${bills.itemsLabel})`,
        firstName: contacts.firstName,
        lastName: contacts.lastName,
        brokerFirstName: brokerUser.firstName,
        brokerLastName: brokerUser.lastName,
        fullCount: sql<number>`(count(*) over ())::int`,
      })
      .from(payments)
      .innerJoin(bills, eq(payments.billId, bills.id))
      .innerJoin(deals, eq(bills.dealId, deals.id))
      .leftJoin(billItems, eq(billItems.id, payments.billItemId))
      .leftJoin(
        dealContacts,
        and(eq(dealContacts.dealId, deals.id), eq(dealContacts.isPrimary, true)),
      )
      .leftJoin(contacts, eq(dealContacts.contactId, contacts.id))
      .leftJoin(brokerUser, eq(bills.brokerUserId, brokerUser.id))
      .where(where)
      .orderBy(desc(payments.paidOn), desc(payments.createdAt))
      .limit(input.pageSize)
      .offset((input.page - 1) * input.pageSize),
    db
      .select({
        count: sql<number>`count(*)::int`,
        collected: sql<string>`coalesce(sum(${payments.amount}), 0)`,
        thisMonth: sql<string>`coalesce(sum(${payments.amount}) filter (where ${gte(payments.paidOn, `${manilaDate().slice(0, 7)}-01`)}), 0)`,
        thisMonthCount: sql<number>`(count(*) filter (where ${gte(payments.paidOn, `${manilaDate().slice(0, 7)}-01`)}))::int`,
        // By what each payment was for.
        reservation: sql<string>`coalesce(sum(${payments.amount}) filter (where ${payments.classification} = 'reservation'), 0)`,
        reservationCount: sql<number>`(count(*) filter (where ${payments.classification} = 'reservation'))::int`,
        monthly: sql<string>`coalesce(sum(${payments.amount}) filter (where ${payments.classification} = 'monthly'), 0)`,
        monthlyCount: sql<number>`(count(*) filter (where ${payments.classification} = 'monthly'))::int`,
      })
      .from(payments)
      .innerJoin(bills, eq(payments.billId, bills.id))
      .innerJoin(deals, eq(bills.dealId, deals.id))
      .where(base),
  ]);

  return {
    rows,
    total: rows[0]?.fullCount ?? 0,
    summary: summary ?? {
      count: 0,
      collected: "0",
      thisMonth: "0",
      thisMonthCount: 0,
      reservation: "0",
      reservationCount: 0,
      monthly: "0",
      monthlyCount: 0,
    },
  };
}

/**
 * Bills in the user's data access that still have a balance, for the "Record payment" picker,
 * each with its units and parking slots that still owe something.
 */
export async function listOpenBills() {
  const context = await paymentsContext();
  const open = await db
    .select({
      id: bills.id,
      reservationDiscount: bills.reservationDiscount,
      dealCode: deals.dealCode,
      unitLabel: bills.itemsLabel,
      firstName: contacts.firstName,
      lastName: contacts.lastName,
      balance: sql<string>`${total} - ${paid}`,
      // What Record payment fills in: the fees quoted, and reservation payments made so far.
      reservationFee: dealReservationFee,
      monthlyAmortization: dealMonthlyAmortization,
      reservationPaid: billPaid("reservation"),
    })
    .from(bills)
    .innerJoin(deals, eq(bills.dealId, deals.id))
    .leftJoin(
      dealContacts,
      and(eq(dealContacts.dealId, deals.id), eq(dealContacts.isPrimary, true)),
    )
    .leftJoin(contacts, eq(dealContacts.contactId, contacts.id))
    .where(
      and(
        eq(bills.organizationId, context.organizationId),
        isNull(deals.deletedAt),
        dealInDataScope(context),
        inArray(deals.status, ["open", "won"]),
        sql`${paid} < ${total}`,
      ),
    )
    .orderBy(asc(deals.dealCode))
    .limit(500);
  const billIds = open.map((bill) => bill.id);
  const [items, paidRows] = billIds.length
    ? await Promise.all([
        db
          .select({
            id: billItems.id,
            billId: billItems.billId,
            unitLabel: billItems.unitLabel,
            unitPrice: billItems.unitPrice,
            vatRate: billItems.vatRate,
            miscellaneousFee: billItems.miscellaneousFee,
            reservationFee: billItems.reservationFee,
            monthlyAmortization: billItems.monthlyAmortization,
          })
          .from(billItems)
          .where(inArray(billItems.billId, billIds))
          .orderBy(asc(billItems.position)),
        db
          .select({
            billItemId: payments.billItemId,
            paid: sql<string>`sum(${payments.amount})`,
            reservationPaid: sql<string>`coalesce(sum(${payments.amount}) filter (where ${payments.classification} = 'reservation'), 0)`,
          })
          .from(payments)
          .where(and(inArray(payments.billId, billIds), isNull(payments.deletedAt)))
          .groupBy(payments.billItemId),
      ])
    : [[], []];
  const paidOn = new Map(paidRows.map((row) => [row.billItemId, row]));
  return open.map((bill) => {
    const own = items.filter((item) => item.billId === bill.id);
    const totals = lineTotals(own, bill.reservationDiscount).map((line) => line.total);
    const whole = totals.reduce((sum, total) => sum + total, 0);
    const lines = own.flatMap((item, index) => {
      const paid = paidOn.get(item.id);
      const balance = totals[index] - toCents(paid?.paid ?? 0);
      return balance > 0
        ? [
            {
              id: item.id,
              unitLabel: item.unitLabel,
              balance: toAmount(balance / 100),
              reservationFee:
                item.reservationFee ?? shareAmount(bill.reservationFee, totals[index], whole),
              monthlyAmortization:
                item.monthlyAmortization ??
                shareAmount(bill.monthlyAmortization, totals[index], whole),
              reservationPaid: paid?.reservationPaid ?? "0",
            },
          ]
        : [];
    });
    return { ...bill, lines };
  });
}
