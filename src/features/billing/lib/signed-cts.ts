import "server-only";

import { and, asc, eq, sql } from "drizzle-orm";
import type { db } from "@/db";
import { billItems, bills } from "@/db/schema";

type Reader = Pick<typeof db, "select">;

/** The document type a signed contract to sell is filed under. */
export const signedCtsType = "contract_to_sell";

/**
 * Each line of the opportunity's bill (a unit, a House improvement, a parking slot) with its
 * latest signed CTS, or null. Each line is a contract of its own; Won needs them all.
 */
export async function signedCtsLines(reader: Reader, organizationId: string, dealId: string) {
  return reader
    .select({
      id: billItems.id,
      label: billItems.unitLabel,
      documentId: sql<string | null>`(
        select "d"."id" from "documents" "d"
        where "d"."bill_item_id" = ${billItems.id}
          and "d"."document_type" = ${signedCtsType}
          and "d"."archived_at" is null
        order by "d"."created_at" desc limit 1
      )`,
    })
    .from(billItems)
    .innerJoin(bills, eq(bills.id, billItems.billId))
    .where(and(eq(bills.dealId, dealId), eq(bills.organizationId, organizationId)))
    .orderBy(asc(billItems.position));
}

/** Whether every bill line has its signed CTS; false without a bill. */
export async function allCtsSigned(reader: Reader, organizationId: string, dealId: string) {
  const lines = await signedCtsLines(reader, organizationId, dealId);
  return lines.length > 0 && lines.every((line) => line.documentId);
}
