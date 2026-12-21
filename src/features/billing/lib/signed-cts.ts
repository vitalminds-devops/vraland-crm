import "server-only";

import { and, asc, desc, eq, isNull, sql, type SQL, type Column } from "drizzle-orm";
import type { db } from "@/db";
import { billItems, bills, deals, documents, properties, units } from "@/db/schema";
import { signedCtsType } from "./document-types";

type Reader = Pick<typeof db, "select">;

/**
 * Whether the opportunity's CTS sells a bill line: anything but a unit of another development,
 * which this development's template can't sell. The CTS page offers only these lines, and Won
 * waits only for these, so the two never disagree. Needs `units` and `properties` joined.
 */
export const ctsSellsLine = (developmentId: Column | SQL | string | null) =>
  sql<boolean>`(${billItems.unitId} is null or coalesce(${units.developmentId}, ${properties.developmentId}) is not distinct from ${developmentId})`;

/**
 * Each line of the opportunity's bill that its CTS sells (a unit, a House improvement, a parking
 * slot) with its latest signed CTS, or null. Each line is a contract of its own; Won needs them all.
 */
export async function signedCtsLines(reader: Reader, organizationId: string, dealId: string) {
  // One join, newest file first; each line keeps its first (latest) file.
  const rows = await reader
    .select({ id: billItems.id, label: billItems.unitLabel, documentId: documents.id })
    .from(billItems)
    .innerJoin(bills, eq(bills.id, billItems.billId))
    .innerJoin(deals, eq(deals.id, bills.dealId))
    .leftJoin(units, eq(units.id, billItems.unitId))
    .leftJoin(properties, eq(properties.id, units.propertyId))
    .leftJoin(
      documents,
      and(
        eq(documents.billItemId, billItems.id),
        eq(documents.documentType, signedCtsType),
        isNull(documents.archivedAt),
      ),
    )
    .where(
      and(
        eq(bills.dealId, dealId),
        eq(bills.organizationId, organizationId),
        ctsSellsLine(deals.developmentId),
      ),
    )
    .orderBy(asc(billItems.position), asc(billItems.id), desc(documents.createdAt));
  return rows.filter((row, index) => index === 0 || rows[index - 1].id !== row.id);
}

/** Whether every bill line has its signed CTS; false without a bill. */
export async function allCtsSigned(reader: Reader, organizationId: string, dealId: string) {
  const lines = await signedCtsLines(reader, organizationId, dealId);
  return lines.length > 0 && lines.every((line) => line.documentId);
}
