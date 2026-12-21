import "server-only";

import { createHash } from "node:crypto";
import type { db } from "@/db";
import { auditLogs, documents } from "@/db/schema";
import { getDocumentStorage } from "@/lib/storage/document-storage";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Stores a file billing keeps on an opportunity (a transaction slip, a signed CTS) as a final,
 * sensitive document, with its audit log. Runs inside the caller's transaction; the caller
 * removes `key` from storage if the transaction fails.
 */
export async function storeDealFile(
  tx: Transaction,
  input: {
    id: string;
    key: string;
    file: { name: string; type: string; size: number };
    body: Buffer;
    organizationId: string;
    userId: string;
    dealId: string;
    billItemId?: string;
    documentType: string;
    category: string;
    signedAt?: Date;
    /** Extra facts for the audit log, besides the type and opportunity. */
    audit?: Record<string, unknown>;
  },
) {
  await getDocumentStorage().put(input.key, input.body);
  await tx.insert(documents).values({
    id: input.id,
    organizationId: input.organizationId,
    dealId: input.dealId,
    billItemId: input.billItemId,
    name: input.file.name.slice(0, 220),
    documentType: input.documentType,
    category: input.category,
    isSensitive: true,
    status: "final",
    storageKey: input.key,
    mimeType: input.file.type,
    fileSizeBytes: input.file.size,
    checksumSha256: createHash("sha256").update(input.body).digest("hex"),
    signedAt: input.signedAt,
    createdBy: input.userId,
  });
  await tx.insert(auditLogs).values({
    organizationId: input.organizationId,
    actorUserId: input.userId,
    action: "create",
    entityType: "document",
    entityId: input.id,
    newValues: { documentType: input.documentType, dealId: input.dealId, ...input.audit },
  });
}
