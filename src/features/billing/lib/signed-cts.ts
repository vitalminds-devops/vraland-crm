import "server-only";

import { and, desc, eq, isNull } from "drizzle-orm";
import type { db } from "@/db";
import { documents } from "@/db/schema";

type Reader = Pick<typeof db, "select">;

/** The document type a signed contract to sell is filed under. */
export const signedCtsType = "contract_to_sell";

/** The latest signed CTS uploaded for an opportunity, or null. Won needs one. */
export async function latestSignedCts(
  reader: Reader,
  organizationId: string,
  dealId: string,
): Promise<string | null> {
  const [row] = await reader
    .select({ id: documents.id })
    .from(documents)
    .where(
      and(
        eq(documents.organizationId, organizationId),
        eq(documents.dealId, dealId),
        eq(documents.documentType, signedCtsType),
        isNull(documents.archivedAt),
      ),
    )
    .orderBy(desc(documents.createdAt))
    .limit(1);
  return row?.id ?? null;
}
