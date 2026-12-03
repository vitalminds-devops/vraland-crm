import { and, eq, isNull, ne, or, sql } from "drizzle-orm";

import { db } from "@/db";
import { contacts } from "@/db/schema";

import {
  normalizeContactEmail,
  normalizeFullName,
  normalizedMobileValues,
  type DuplicateCheckInput,
  type DuplicateMatch,
} from "./contact-duplicates";

/** Columns selected to build a duplicate summary. */
const duplicateContactColumns = {
  id: contacts.id,
  contactCode: contacts.contactCode,
  firstName: contacts.firstName,
  lastName: contacts.lastName,
} as const;

export async function findDuplicateMatch(
  organizationId: string,
  input: DuplicateCheckInput,
  options: { excludeContactId?: string } = {},
): Promise<DuplicateMatch | null> {
  const email = normalizeContactEmail(input.email);
  const mobiles = normalizedMobileValues(input);
  const where = [
    eq(contacts.organizationId, organizationId),
    isNull(contacts.deletedAt),
    options.excludeContactId ? ne(contacts.id, options.excludeContactId) : undefined,
  ];

  if (email) {
    const [exact] = await db
      .select(duplicateContactColumns)
      .from(contacts)
      .where(and(...where, eq(contacts.emailNormalized, email)))
      .limit(1);
    if (exact) return { kind: "exact", reason: "email", contact: exact };
  }
  // A shared mobile number only warns: family members often use one phone.
  if (mobiles.length) {
    const [sameMobile] = await db
      .select(duplicateContactColumns)
      .from(contacts)
      .where(
        and(
          ...where,
          or(
            ...mobiles.map((mobile) =>
              or(
                eq(contacts.mobilePhoneNormalized1, mobile),
                eq(contacts.mobilePhoneNormalized2, mobile),
                eq(contacts.mobilePhoneNormalized3, mobile),
              ),
            ),
          ),
        ),
      )
      .limit(1);
    if (sameMobile) return { kind: "possible", reason: "mobile", contact: sameMobile };
  }

  const nameKey = normalizeFullName(input.firstName, input.middleName, input.lastName);
  if (!nameKey) return null;
  const [nameMatch] = await db
    .select(duplicateContactColumns)
    .from(contacts)
    .where(
      and(
        eq(contacts.organizationId, organizationId),
        isNull(contacts.deletedAt),
        options.excludeContactId ? ne(contacts.id, options.excludeContactId) : undefined,
        eq(
          sql`lower(trim(concat_ws(' ', ${contacts.firstName}, nullif(trim(coalesce(${contacts.middleName}, '')), ''), ${contacts.lastName})))`,
          nameKey,
        ),
      ),
    )
    .limit(1);
  return nameMatch ? { kind: "possible", reason: "name", contact: nameMatch } : null;
}
