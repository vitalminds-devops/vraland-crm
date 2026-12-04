import "server-only";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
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
  pipelineStages,
  properties,
  unitTypes,
  units,
} from "@/db/schema";
import { billApplicantSchema } from "@/features/billing/schemas/bill-applicant.schema";
import { canAccessResource, requirePermission } from "@/lib/permissions/authorization";
import { manilaToday } from "@/lib/utils/manila-time";
import type { FloorLayout, UnitDesign } from "@/features/properties/lib/floor-layout";
import { latestBuyer, unitArea, withoutParking, type CtsInput } from "../lib/cts";

/**
 * Whether the opportunity can have its CTS made: its development has a template and it has
 * reached Reservation without being lost or cancelled. Needs `deals`, `developments` and
 * `pipelineStages` (its stage) in the query.
 */
export const ctsStageReached = sql<boolean>`coalesce(${developments.ctsTemplateStorageKey} is not null
  and not (${pipelineStages.isLostStage} or ${pipelineStages.isCancelledStage})
  and ${pipelineStages.position} >= (
    select reserved.position from pipeline_stages reserved
    where reserved.organization_id = ${deals.organizationId} and reserved.slug = 'reservation'
  ), false)`;

export const dealHasBill = sql<boolean>`exists (select 1 from bills where bills.deal_id = ${deals.id})`;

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

/** The template and every value its fields take, or null when the CTS can't be made yet. */
export async function getDealCts(id: string) {
  const context = await requirePermission("deals.view");
  if (!(await canAccessResource(context, { type: "deal", id }))) return null;
  const [record] = await db
    .select({
      code: deals.dealCode,
      unitIds: deals.unitIds,
      developmentId: deals.developmentId,
      parkingReservationFee: deals.parkingReservationFee,
      parkingMonthly: deals.parkingMonthlyAmortization,
      storageKey: developments.ctsTemplateStorageKey,
      city: developments.city,
      bill: bills,
    })
    .from(deals)
    .innerJoin(pipelineStages, eq(deals.stageId, pipelineStages.id))
    .innerJoin(developments, eq(deals.developmentId, developments.id))
    .innerJoin(bills, eq(bills.dealId, deals.id))
    .where(and(eq(deals.id, id), eq(deals.organizationId, context.organizationId), ctsStageReached))
    .limit(1);
  if (!record?.storageKey) return null;

  const [[buyer], unitRows, lines, schedule] = await Promise.all([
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
    record.unitIds.length
      ? db
          .select({
            id: units.id,
            developmentId: sql<
              string | null
            >`coalesce(${units.developmentId}, ${properties.developmentId})`,
            code: units.identifier,
            floor: floors.label,
            floorLayout: floors.layout,
            type: unitTypes.name,
            own: units.floorArea,
            typeArea: unitTypes.floorArea,
            typeDesign: unitTypes.layout,
          })
          .from(units)
          .innerJoin(floors, eq(units.floorId, floors.id))
          .innerJoin(properties, eq(units.propertyId, properties.id))
          .leftJoin(unitTypes, eq(units.unitTypeId, unitTypes.id))
          .where(inArray(units.id, record.unitIds))
          .orderBy(asc(floors.level), asc(units.identifier))
      : [],
    db
      .select({
        unitPrice: billItems.unitPrice,
        vatRate: billItems.vatRate,
        unitId: billItems.unitId,
        parkingSlotId: billItems.parkingSlotId,
      })
      .from(billItems)
      .where(eq(billItems.billId, record.bill.id)),
    db
      .select({
        label: billScheduleRows.label,
        amount: billScheduleRows.amount,
        dueOn: billScheduleRows.dueOn,
      })
      .from(billScheduleRows)
      .where(eq(billScheduleRows.billId, record.bill.id))
      .orderBy(asc(billScheduleRows.position)),
  ]);

  // The CTS sells this development's units only: no parking, in the list or the money.
  const sold = unitRows.filter(
    (unit) => unit.developmentId === record.developmentId && !/parking/i.test(unit.floor),
  );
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
    units: await withAreas(sold),
    ...withoutParking({
      lines,
      unitIds: new Set(sold.map((unit) => unit.id)),
      reservationDiscount: record.bill.reservationDiscount,
      schedule,
      parking: { reservationFee: record.parkingReservationFee, monthly: record.parkingMonthly },
    }),
    signing: { on: manilaToday(), place: record.city ?? "" },
  };
  return { storageKey: record.storageKey, fileName: `CTS ${record.code}.docx`, input };
}

/** What the CTS preview page shows around the contract, or null when it can't be made yet. */
export async function getDealCtsHeader(id: string) {
  const context = await requirePermission("deals.view");
  if (!(await canAccessResource(context, { type: "deal", id }))) return null;
  const [row] = await db
    .select({ code: deals.dealCode, title: deals.title, hasBill: dealHasBill })
    .from(deals)
    .innerJoin(pipelineStages, eq(deals.stageId, pipelineStages.id))
    .innerJoin(developments, eq(deals.developmentId, developments.id))
    .where(and(eq(deals.id, id), eq(deals.organizationId, context.organizationId), ctsStageReached))
    .limit(1);
  return row ?? null;
}
