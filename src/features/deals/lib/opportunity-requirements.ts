import "server-only";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { contacts, dealContacts, deals, documents } from "@/db/schema";
import { requiredDocumentLabel } from "@/features/contacts/lib/contact-options";
import {
  opportunityAddressSchema,
  opportunityInterestSchema,
} from "@/features/contacts/schemas/opportunity-contact.schema";

type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

export const VALID_ID_TYPE = "valid_id";

/** What the lead's primary contact already has on file, for the Opportunity details dialog. */
export async function documentsOnFile(tx: DbTransaction | typeof db, contactId: string) {
  const rows = await tx
    .select({
      id: documents.id,
      mimeType: documents.mimeType,
    })
    .from(documents)
    .where(
      and(
        eq(documents.contactId, contactId),
        isNull(documents.archivedAt),
        eq(documents.documentType, VALID_ID_TYPE),
      ),
    )
    .orderBy(desc(documents.createdAt));
  const [validId] = rows;
  return {
    validId: Boolean(validId),
    /** The newest valid ID, for a preview. */
    validIdFile: validId ? { id: validId.id, mimeType: validId.mimeType } : null,
  };
}

/** Why a lead cannot become an opportunity yet, or null when everything is in place. */
export async function missingOpportunityDetails(
  tx: DbTransaction,
  dealId: string,
): Promise<string | null> {
  const [row] = await tx
    .select({
      amount: deals.amount,
      developmentId: deals.developmentId,
      propertyId: deals.propertyId,
      unitCount: sql<number>`cardinality(${deals.unitIds})`,
      parkingSlotCount: sql<number>`cardinality(${deals.parkingSlotIds})`,
      contactId: contacts.id,
      financing: contacts.financingPreference,
      tinNumber: contacts.tinNumber,
      currentProvince: contacts.currentProvince,
      currentCity: contacts.currentCity,
      currentBarangay: contacts.currentBarangay,
      // Abroad there is no barangay; without the country every address reads as Philippine.
      currentCountry: contacts.currentCountry,
      budgetMin: contacts.budgetMin,
      budgetMax: contacts.budgetMax,
    })
    .from(deals)
    .leftJoin(
      dealContacts,
      and(eq(dealContacts.dealId, deals.id), eq(dealContacts.isPrimary, true)),
    )
    .leftJoin(contacts, eq(dealContacts.contactId, contacts.id))
    .where(eq(deals.id, dealId));
  const missing: string[] = [];
  if (!row?.tinNumber?.trim()) missing.push("TIN number");
  if (!opportunityAddressSchema.safeParse(row).success) missing.push("address");
  if (!opportunityInterestSchema.safeParse(row).success) missing.push("budget range");
  if (!row?.developmentId) missing.push("development");
  if (!row?.propertyId) missing.push("property");
  if (!row?.unitCount && !row?.parkingSlotCount) missing.push("unit or parking");
  if (!row?.financing) missing.push("financing");
  if (!(Number(row?.amount) > 0)) missing.push("amount");
  const files = row?.contactId ? await documentsOnFile(tx, row.contactId) : { validId: false };
  if (!files.validId) missing.push(requiredDocumentLabel(VALID_ID_TYPE).toLowerCase());
  return missing.length ? `Add the ${missing.join(", ")} first.` : null;
}
