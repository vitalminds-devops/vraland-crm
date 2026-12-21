"use server";

import { createHash, randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { auditLogs, billItems, bills, deals, documents, pipelineStages } from "@/db/schema";
import { applyStageChange } from "@/features/deals/lib/apply-stage-change";
import { permissionDenied } from "@/lib/errors";
import { logError } from "@/lib/logger";
import { canAccessResource, requirePermission } from "@/lib/permissions/authorization";
import { canManageBilling } from "@/lib/permissions/policy";
import { getDocumentStorage } from "@/lib/storage/document-storage";
import { documentFileError, requirementFileTypes } from "@/lib/storage/document-validation";
import {
  databaseFailure,
  failure,
  notFoundFailure,
  success,
  validationFailure,
  type ActionResult,
} from "@/lib/types/action-result";
import { allCtsSigned, signedCtsType } from "../lib/signed-cts";

/**
 * Files the signed CTS of one bill line (a unit, a House improvement, a parking slot). Once every
 * line has its own, moves the opportunity from Reservation to Won (see the stage guard).
 */
export async function uploadSignedCts(
  dealIdInput: unknown,
  billItemIdInput: unknown,
  file: unknown,
): Promise<ActionResult<{ id: string; message: string }>> {
  const context = await requirePermission("billing.manage");
  if (!canManageBilling(context))
    return failure(permissionDenied("You don't have permission to manage billing."));
  const dealId = z.string().uuid().safeParse(dealIdInput);
  const billItemId = z.string().uuid().safeParse(billItemIdInput);
  if (!dealId.success) return notFoundFailure("Opportunity");
  if (!billItemId.success) return notFoundFailure("Bill line");
  if (!(file instanceof File)) return validationFailure("Choose the signed CTS file.");
  const fileError = await documentFileError(file, requirementFileTypes);
  if (fileError) return validationFailure(fileError);
  if (!(await canAccessResource(context, { type: "deal", id: dealId.data })))
    return notFoundFailure("Opportunity");

  const id = randomUUID();
  const key = `${context.organizationId}/deals/${id}.${requirementFileTypes[file.type]}`;
  const body = Buffer.from(await file.arrayBuffer());
  let saved = false;
  try {
    const stageSlug = await db.transaction(async (tx) => {
      const [deal] = await tx
        .select({ slug: pipelineStages.slug })
        .from(deals)
        .innerJoin(pipelineStages, eq(deals.stageId, pipelineStages.id))
        .where(and(eq(deals.id, dealId.data), eq(deals.organizationId, context.organizationId)))
        .limit(1);
      if (!deal) return null;
      // The line must be on this opportunity's own bill.
      const [line] = await tx
        .select({ id: billItems.id })
        .from(billItems)
        .innerJoin(bills, eq(bills.id, billItems.billId))
        .where(
          and(
            eq(billItems.id, billItemId.data),
            eq(bills.dealId, dealId.data),
            eq(bills.organizationId, context.organizationId),
          ),
        )
        .limit(1);
      if (!line) return null;
      await getDocumentStorage().put(key, body);
      await tx.insert(documents).values({
        id,
        organizationId: context.organizationId,
        dealId: dealId.data,
        billItemId: billItemId.data,
        name: file.name.slice(0, 220),
        documentType: signedCtsType,
        category: "contract",
        isSensitive: true,
        status: "final",
        storageKey: key,
        mimeType: file.type,
        fileSizeBytes: file.size,
        checksumSha256: createHash("sha256").update(body).digest("hex"),
        signedAt: new Date(),
        createdBy: context.userId,
      });
      await tx.insert(auditLogs).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        action: "create",
        entityType: "document",
        entityId: id,
        newValues: {
          documentType: signedCtsType,
          dealId: dealId.data,
          billItemId: billItemId.data,
        },
      });
      return deal.slug;
    });
    if (stageSlug === null) return notFoundFailure("Opportunity");
    saved = true;
    revalidatePath(`/billing/${dealId.data}`);
    revalidatePath(`/deals/${dealId.data}`);

    // After the upload commits, so a refused move or one awaiting approval never loses the file.
    let moved = "";
    if (
      stageSlug === "reservation" &&
      context.permissions.has("deals.change_stage") &&
      (await allCtsSigned(db, context.organizationId, dealId.data))
    ) {
      const [won] = await db
        .select({ id: pipelineStages.id, name: pipelineStages.name })
        .from(pipelineStages)
        .where(
          and(
            eq(pipelineStages.organizationId, context.organizationId),
            eq(pipelineStages.isWonStage, true),
            eq(pipelineStages.isActive, true),
          ),
        )
        .limit(1);
      if (won) {
        const result = await applyStageChange(context, { dealId: dealId.data, stageId: won.id });
        moved = !result.success
          ? `Not moved to ${won.name}: ${result.error.message}`
          : result.data.approvalRequested
            ? `Sent to ${won.name} for approval.`
            : `Moved to ${won.name}.`;
      }
    }
    return success({ id, message: ["Signed CTS uploaded.", moved].filter(Boolean).join(" ") });
  } catch (error) {
    if (!saved)
      await getDocumentStorage()
        .remove(key)
        .catch(() => undefined);
    logError("Signed CTS upload failed", error, {
      operation: "billing_upload_signed_cts",
      dealId: dealId.data,
    });
    return saved
      ? success({ id, message: "Signed CTS uploaded. Refresh to check the stage." })
      : databaseFailure("Couldn't upload the signed CTS.");
  }
}
