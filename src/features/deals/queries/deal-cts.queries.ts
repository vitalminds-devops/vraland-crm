import "server-only";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  billScheduleRows,
  bills,
  contacts,
  dealContacts,
  deals,
  developments,
  floors,
  pipelineStages,
  unitTypes,
  units,
} from "@/db/schema";
import { billApplicantSchema } from "@/features/billing/schemas/bill-applicant.schema";
import { canAccessResource, requirePermission } from "@/lib/permissions/authorization";
import { manilaToday } from "@/lib/utils/manila-time";
import type { CtsInput } from "../lib/cts";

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

/** The template and every value its fields take, or null when the CTS can't be made yet. */
export async function getDealCts(id: string) {
  const context = await requirePermission("deals.view");
  if (!(await canAccessResource(context, { type: "deal", id }))) return null;
  const [record] = await db
    .select({
      code: deals.dealCode,
      unitIds: deals.unitIds,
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

  const [[buyer], unitRows, schedule] = await Promise.all([
    db
      .select({
        firstName: contacts.firstName,
        middleName: contacts.middleName,
        lastName: contacts.lastName,
        citizenship: contacts.citizenship,
        spouseName: contacts.spouseName,
        addressLine1: contacts.currentAddressLine1,
        barangay: contacts.currentBarangay,
        city: contacts.currentCity,
        province: contacts.currentProvince,
        phone: contacts.mobilePhone1,
        email: contacts.email,
        tin: contacts.tinNumber,
      })
      .from(dealContacts)
      .innerJoin(contacts, eq(dealContacts.contactId, contacts.id))
      .where(eq(dealContacts.dealId, id))
      .orderBy(desc(dealContacts.isPrimary))
      .limit(1),
    record.unitIds.length
      ? db
          .select({
            code: units.identifier,
            floor: floors.label,
            type: unitTypes.name,
            area: sql<string | null>`coalesce(${units.floorArea}, ${unitTypes.floorArea})`,
          })
          .from(units)
          .innerJoin(floors, eq(units.floorId, floors.id))
          .leftJoin(unitTypes, eq(units.unitTypeId, unitTypes.id))
          .where(inArray(units.id, record.unitIds))
          .orderBy(asc(floors.level), asc(units.identifier))
      : [],
    db
      .select({ label: billScheduleRows.label, amount: billScheduleRows.amount })
      .from(billScheduleRows)
      .where(eq(billScheduleRows.billId, record.bill.id))
      .orderBy(asc(billScheduleRows.position)),
  ]);

  // The bill's applicant details are what was checked at reservation; the contact fills the gaps.
  const applicant = billApplicantSchema.safeParse(record.bill.applicantDetails ?? {}).data;
  const name = (first?: string | null, middle?: string | null, last?: string | null) =>
    [first, middle, last].filter(Boolean).join(" ");
  const input: CtsInput = {
    buyer: {
      name:
        name(applicant?.firstName, applicant?.middleName, applicant?.lastName) ||
        name(buyer?.firstName, buyer?.middleName, buyer?.lastName),
      citizenship: applicant?.citizenship || buyer?.citizenship || "",
      spouse: buyer?.spouseName ?? "",
      address:
        applicant?.completeAddress ||
        joined(buyer?.addressLine1, buyer?.barangay, buyer?.city, buyer?.province),
      phone: applicant?.mobileNumber || buyer?.phone || "",
      email: applicant?.emailAddress || buyer?.email || "",
      tin: applicant?.tinNumber || buyer?.tin || "",
    },
    units: unitRows,
    bill: record.bill,
    schedule,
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
