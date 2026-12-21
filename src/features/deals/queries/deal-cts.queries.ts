import "server-only";
import { and, asc, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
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
  parkingSlots,
  payments,
  pipelineStages,
  properties,
  unitTypes,
  units,
} from "@/db/schema";
import { billApplicantSchema } from "@/features/billing/schemas/bill-applicant.schema";
import { canAccessResource, requirePermission } from "@/lib/permissions/authorization";
import { hasPermission } from "@/lib/permissions/policy";
import { manilaToday } from "@/lib/utils/manila-time";
import { toAmount } from "@/lib/utils/money";
import { lineTotals, shareAmount, shareSchedule } from "@/features/billing/lib/bill-lines";
import { defaultSchedule, withUnitBalanceDate } from "@/features/billing/lib/payment-schedule";
import { isParkingFloor, isParkingLine, splitLines } from "@/features/billing/lib/parking-lines";
import type { FloorLayout, UnitDesign } from "@/features/properties/lib/floor-layout";
import { forLine, latestBuyer, unitArea, type CtsInput } from "../lib/cts";

export const dealHasBill = sql<boolean>`exists (select 1 from bills where bills.deal_id = ${deals.id})`;

/**
 * Whether the opportunity offers its CTS: its development has a template, it isn't lost or
 * cancelled, and it is billed or has reached Reservation (where the button shows until the bill
 * is made). Needs `deals`, `developments` and `pipelineStages` (its stage) in the query.
 */
export const ctsAvailable = sql<boolean>`coalesce(${developments.ctsTemplateStorageKey} is not null
  and not (${pipelineStages.isLostStage} or ${pipelineStages.isCancelledStage})
  and (${dealHasBill} or ${pipelineStages.position} >= (
    select reserved.position from pipeline_stages reserved
    where reserved.organization_id = ${deals.organizationId} and reserved.slug = 'reservation'
  )), false)`;

const joined = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(", ");

type UnitRow = {
  id: string;
  code: string;
  floor: string;
  floorLayout: FloorLayout | null;
  type: string | null;
  own: string | null;
  typeArea: string | null;
  typeDesign: UnitDesign | null;
};

/**
 * Each unit's type and floor area for the CTS. A unit placed on its floor plan from a type but
 * never linked to it still takes that type, and its area comes from wherever one is recorded.
 */
async function withAreas(rows: UnitRow[]): Promise<CtsInput["units"]> {
  const placed = rows.map((row) => row.floorLayout?.units.find((spot) => spot.unitId === row.id));
  const typeIds = [
    ...new Set(placed.flatMap((spot, index) => (spot && !rows[index].type ? [spot.typeId] : []))),
  ];
  const drawnTypes = typeIds.length
    ? new Map(
        (
          await db
            .select({
              id: unitTypes.id,
              name: unitTypes.name,
              floorArea: unitTypes.floorArea,
              layout: unitTypes.layout,
            })
            .from(unitTypes)
            .where(inArray(unitTypes.id, typeIds))
        ).map((type) => [type.id, type]),
      )
    : new Map();
  return rows.map((row, index) => {
    const spot = placed[index];
    const drawnType = !row.type && spot ? drawnTypes.get(spot.typeId) : undefined;
    return {
      code: row.code,
      floor: row.floor,
      type: row.type ?? drawnType?.name ?? null,
      area: unitArea({
        own: row.own,
        typeArea: row.typeArea ?? drawnType?.floorArea ?? null,
        placement: spot ? { w: spot.w, h: spot.h } : null,
        typeDesign: row.typeDesign ?? drawnType?.layout ?? null,
      }),
    };
  });
}

const slotFloors = alias(floors, "slot_floors");
const unitFloors = alias(floors, "unit_floors");

/**
 * A bill's lines for the CTS, each a contract of its own: a unit, a parking slot or any other
 * line. A unit of another development is left out of `choosable`, since this development's
 * template doesn't sell it, but still counts in the bill's money.
 */
async function ctsLines(billId: string, developmentId: string | null) {
  const rows = await db
    .select({
      id: billItems.id,
      unitLabel: billItems.unitLabel,
      unitPrice: billItems.unitPrice,
      miscellaneousFee: billItems.miscellaneousFee,
      vatRate: billItems.vatRate,
      miscOnBalance: billItems.miscOnBalance,
      reservationFee: billItems.reservationFee,
      monthlyAmortization: billItems.monthlyAmortization,
      unitId: billItems.unitId,
      houseImprovement: billItems.houseImprovement,
      unitDevelopmentId: sql<
        string | null
      >`coalesce(${units.developmentId}, ${properties.developmentId})`,
      slotCode: parkingSlots.identifier,
      slotFloor: slotFloors.label,
      // A unit on a floor named Parking is sold as parking.
      unitFloor: unitFloors.label,
    })
    .from(billItems)
    .leftJoin(units, eq(billItems.unitId, units.id))
    .leftJoin(unitFloors, eq(units.floorId, unitFloors.id))
    .leftJoin(properties, eq(units.propertyId, properties.id))
    .leftJoin(parkingSlots, eq(billItems.parkingSlotId, parkingSlots.id))
    .leftJoin(slotFloors, eq(parkingSlots.floorId, slotFloors.id))
    .where(eq(billItems.billId, billId))
    .orderBy(asc(billItems.position));
  return rows.map((row) => ({
    ...row,
    choosable: !row.unitId || row.unitDevelopmentId === developmentId,
  }));
}

/**
 * The template and every value its fields take for one bill line (the first when `lineId` isn't
 * one of them), or null when the CTS can't be made yet.
 */
export async function getDealCts(id: string, lineId?: string | null) {
  const context = await requirePermission("deals.view");
  // The contract prints the bill (prices, discount, schedule) and the buyer's TIN: billing data.
  if (!hasPermission(context, "billing.view")) return null;
  if (!(await canAccessResource(context, { type: "deal", id }))) return null;
  const [record] = await db
    .select({
      code: deals.dealCode,
      developmentId: deals.developmentId,
      reservationFee: deals.reservationFee,
      monthlyAmortization: deals.monthlyAmortization,
      storageKey: developments.ctsTemplateStorageKey,
      fitOutKey: developments.fitOutTemplateStorageKey,
      city: developments.city,
      bill: bills,
    })
    .from(deals)
    .innerJoin(pipelineStages, eq(deals.stageId, pipelineStages.id))
    .innerJoin(developments, eq(deals.developmentId, developments.id))
    .innerJoin(bills, eq(bills.dealId, deals.id))
    .where(and(eq(deals.id, id), eq(deals.organizationId, context.organizationId), ctsAvailable))
    .limit(1);
  if (!record?.storageKey) return null;

  const [[buyer], lines, savedSchedule, paid] = await Promise.all([
    db
      .select({
        firstName: contacts.firstName,
        middleName: contacts.middleName,
        lastName: contacts.lastName,
        citizenship: contacts.citizenship,
        spouseName: contacts.spouseName,
        civilStatus: contacts.civilStatus,
        addressLine1: contacts.currentAddressLine1,
        barangay: contacts.currentBarangay,
        city: contacts.currentCity,
        province: contacts.currentProvince,
        phone: contacts.mobilePhone1,
        email: contacts.email,
        tin: contacts.tinNumber,
        updatedAt: contacts.updatedAt,
      })
      .from(dealContacts)
      .innerJoin(contacts, eq(dealContacts.contactId, contacts.id))
      .where(eq(dealContacts.dealId, id))
      .orderBy(desc(dealContacts.isPrimary))
      .limit(1),
    ctsLines(record.bill.id, record.developmentId),
    db
      .select({
        billItemId: billScheduleRows.billItemId,
        label: billScheduleRows.label,
        amount: billScheduleRows.amount,
        dueOn: billScheduleRows.dueOn,
      })
      .from(billScheduleRows)
      .where(eq(billScheduleRows.billId, record.bill.id))
      .orderBy(asc(billScheduleRows.position)),
    db
      .select({ paidOn: payments.paidOn, classification: payments.classification })
      .from(payments)
      .where(and(eq(payments.billId, record.bill.id), isNull(payments.deletedAt)))
      .orderBy(asc(payments.paidOn), asc(payments.createdAt)),
  ]);
  // The schedule the bill shows: the one staff saved, else the one suggested from the quoted
  // terms, counted from the reservation, as on the Billing page.
  const choices = lines.filter((line) => line.choosable);
  const chosen = choices.find((line) => line.id === lineId) ?? choices[0];
  if (!chosen) return null;
  // A House improvement line is made from the Fit-Out Agreement; there is nothing to make
  // until that template is uploaded.
  const storageKey = chosen.houseImprovement ? record.fitOutKey : record.storageKey;
  if (!storageKey) return null;
  // The line's own schedule, as Billing shows it: the one staff saved, else its part of a
  // whole-bill schedule from before, else one made from its part of the quoted terms.
  const totals = lineTotals(lines, record.bill.reservationDiscount).map((line) => line.total);
  const whole = totals.reduce((sum, total) => sum + total, 0);
  // A line's schedule as Billing shows it: the one staff saved, else its part of a whole-bill
  // schedule from before, else one made from its part of the quoted terms.
  const shared = savedSchedule.filter((row) => !row.billItemId);
  const startOn =
    paid.find((payment) => payment.classification === "reservation")?.paidOn ??
    paid[0]?.paidOn ??
    manilaToday();
  const scheduleOf = (line: (typeof lines)[number]) => {
    const part = totals[lines.indexOf(line)];
    const own = savedSchedule.filter((row) => row.billItemId === line.id);
    return {
      saved: own.length > 0,
      rows: own.length
        ? own
        : shared.length
          ? shareSchedule(shared, part, whole)
          : defaultSchedule({
              total: toAmount(part / 100),
              // A House improvement has its own terms (else 0), never a share of the quote.
              reservationFee:
                line.reservationFee ??
                (line.houseImprovement ? null : shareAmount(record.reservationFee, part, whole)),
              monthlyAmortization:
                line.monthlyAmortization ??
                (line.houseImprovement
                  ? null
                  : shareAmount(record.monthlyAmortization, part, whole)),
              startOn,
            }),
    };
  };
  const chosenSchedule = scheduleOf(chosen);
  // A House improvement with no monthly payments pays its Balance with its unit's, as in Billing.
  const unitLine = chosen.houseImprovement
    ? lines.find(
        (line) => line.unitId === chosen.unitId && !line.houseImprovement && line.id !== chosen.id,
      )
    : undefined;
  const schedule =
    unitLine && !chosenSchedule.saved
      ? withUnitBalanceDate(chosenSchedule.rows, scheduleOf(unitLine).rows)
      : chosenSchedule.rows;
  const unitRows = chosen.unitId
    ? await db
        .select({
          id: units.id,
          code: units.identifier,
          floor: floors.label,
          floorLayout: floors.layout,
          type: unitTypes.name,
          tower: properties.title,
          own: units.floorArea,
          typeArea: unitTypes.floorArea,
          typeDesign: unitTypes.layout,
        })
        .from(units)
        .innerJoin(floors, eq(units.floorId, floors.id))
        .innerJoin(properties, eq(units.propertyId, properties.id))
        .leftJoin(unitTypes, eq(units.unitTypeId, unitTypes.id))
        .where(eq(units.id, chosen.unitId))
    : [];
  const applicant = billApplicantSchema.safeParse(record.bill.applicantDetails ?? {}).data;
  const name = (first?: string | null, middle?: string | null, last?: string | null) =>
    [first, middle, last].filter(Boolean).join(" ");
  const fromContact = {
    name: name(buyer?.firstName, buyer?.middleName, buyer?.lastName),
    citizenship: buyer?.citizenship ?? "",
    address: joined(buyer?.addressLine1, buyer?.barangay, buyer?.city, buyer?.province),
    phone: buyer?.phone ?? "",
    email: buyer?.email ?? "",
    tin: buyer?.tin ?? "",
    civilStatus: buyer?.civilStatus ?? "",
  };
  const input: CtsInput = {
    buyer: {
      ...latestBuyer(
        { details: fromContact, savedAt: buyer?.updatedAt ?? new Date(0) },
        applicant && record.bill.applicantDetails
          ? {
              details: {
                name: name(applicant.firstName, applicant.middleName, applicant.lastName),
                citizenship: applicant.citizenship,
                address: applicant.completeAddress,
                phone: applicant.mobileNumber,
                email: applicant.emailAddress,
                tin: applicant.tinNumber,
                civilStatus: applicant.civilStatus,
              },
              savedAt: record.bill.updatedAt,
            }
          : null,
      ),
      spouse: buyer?.spouseName ?? "",
    },
    units: unitRows.length
      ? (await withAreas(unitRows)).map((unit, index) =>
          // A parking space added as a unit on a Parking floor is sold as parking: no unit
          // type, and only an area of its own (never the unit type's).
          isParkingFloor(unitRows[index].floor)
            ? { ...unit, type: "Parking", area: unitRows[index].own ? unit.area : null }
            : unit,
        )
      : [
          {
            type: chosen.slotCode ? "Parking" : null,
            code: chosen.slotCode ?? chosen.unitLabel,
            floor: chosen.slotFloor,
            area: null,
          },
        ],
    ...forLine({
      lines: lines.map((line) => ({ ...line, chosen: line.id === chosen.id })),
      reservationDiscount: record.bill.reservationDiscount,
      schedule,
      miscOnBalance: chosen.miscOnBalance,
    }),
    signing: { on: manilaToday(), place: record.city ?? "" },
    tower: unitRows[0]?.tower ?? "",
    // The unit's own line: this one, or for a House improvement line, the unit it goes with.
    unitPrice: lines.find(
      (line) => line.unitId && line.unitId === chosen.unitId && !line.houseImprovement,
    )?.unitPrice,
  };
  const label = unitRows[0]?.code ?? chosen.slotCode ?? chosen.unitLabel;
  return {
    storageKey,
    fileName: `${chosen.houseImprovement ? "Fit-out" : "CTS"} ${record.code} ${label}.docx`,
    input,
  };
}

/**
 * What the CTS preview page shows around the contract, with the bill lines it can be made for,
 * or null when it can't be made yet.
 */
export async function getDealCtsHeader(id: string) {
  const context = await requirePermission("deals.view");
  // The contract prints the bill (prices, discount, schedule) and the buyer's TIN: billing data.
  if (!hasPermission(context, "billing.view")) return null;
  if (!(await canAccessResource(context, { type: "deal", id }))) return null;
  const [row] = await db
    .select({
      code: deals.dealCode,
      title: deals.title,
      developmentId: deals.developmentId,
      billId: bills.id,
    })
    .from(deals)
    .innerJoin(pipelineStages, eq(deals.stageId, pipelineStages.id))
    .innerJoin(developments, eq(deals.developmentId, developments.id))
    .innerJoin(bills, eq(bills.dealId, deals.id))
    .where(and(eq(deals.id, id), eq(deals.organizationId, context.organizationId), ctsAvailable))
    .limit(1);
  if (!row) return null;
  const lines = (await ctsLines(row.billId, row.developmentId)).filter((line) => line.choosable);
  return {
    code: row.code,
    title: row.title,
    lines: lines.map((line) => {
      const parking = isParkingLine({
        ...line,
        parkingSlotId: line.slotCode,
        floor: line.unitFloor,
      });
      // Named as parking in the picker, by its slot, even when its line reads as a unit.
      const label = !parking
        ? line.unitLabel
        : line.slotCode
          ? `Parking · Slot ${line.slotCode}`
          : /^Parking/.test(line.unitLabel)
            ? line.unitLabel
            : `Parking · ${line.unitLabel}`;
      return { id: line.id, label, parking };
    }),
  };
}

/**
 * The opportunity's value as units and parking, from its bill's lines (a unit on a floor named
 * Parking counts as parking), so it reads as the bill and the CTS do. Null unless the bill has
 * both, since parking alone is the whole value.
 */
export async function dealValueSplit(dealId: string) {
  const lines = await db
    .select({
      unitPrice: billItems.unitPrice,
      unitLabel: billItems.unitLabel,
      unitId: billItems.unitId,
      parkingSlotId: billItems.parkingSlotId,
      floor: floors.label,
    })
    .from(bills)
    .innerJoin(billItems, eq(billItems.billId, bills.id))
    .leftJoin(units, eq(billItems.unitId, units.id))
    .leftJoin(floors, eq(units.floorId, floors.id))
    .where(eq(bills.dealId, dealId));
  const split = splitLines(
    lines.map((line) => ({
      unitPrice: line.unitPrice,
      parking: isParkingLine(line),
    })),
  );
  return split.parking.length && split.units.length
    ? { units: (split.unitsTotal / 100).toFixed(2), parking: (split.parkingTotal / 100).toFixed(2) }
    : null;
}
