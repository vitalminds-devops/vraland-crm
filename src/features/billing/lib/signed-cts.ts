import "server-only";

import { and, asc, desc, eq, isNull } from "drizzle-orm";
import type { db } from "@/db";
import { billItems, bills, documents } from "@/db/schema";
import { signedCtsType } from "./document-types";

type Reader = Pick<typeof db, "select">;

/**
 * Each line of the opportunity's bill (a unit, a House improvement, a parking slot) with its
 * latest signed CTS, or null. Each line is a contract of its own; Won needs them all.
 */
export async function signedCtsLines(reader: Reader, organizationId: string, dealId: string) {
  // One join, newest file first; each line keeps its first (latest) file.
  const rows = await reader
    .select({ id: billItems.id, label: billItems.unitLabel, documentId: documents.id })
    .from(billItems)
    .innerJoin(bills, eq(bills.id, billItems.billId))
    .leftJoin(
      documents,
      and(
        eq(documents.billItemId, billItems.id),
        eq(documents.documentType, signedCtsType),
        isNull(documents.archivedAt),
      ),
    )
    .where(and(eq(bills.dealId, dealId), eq(bills.organizationId, organizationId)))
    .orderBy(asc(billItems.position), asc(billItems.id), desc(documents.createdAt));
  return rows.filter((row, index) => index === 0 || rows[index - 1].id !== row.id);
}

/** Whether every bill line has its signed CTS; false without a bill. */
export async function allCtsSigned(reader: Reader, organizationId: string, dealId: string) {
  const lines = await signedCtsLines(reader, organizationId, dealId);
  return lines.length > 0 && lines.every((line) => line.documentId);
}
