"use server";

import { randomUUID } from "node:crypto";

import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { db } from "@/db";
import { auditLogs, developments } from "@/db/schema";
import { ctsTemplateError } from "@/features/deals/lib/cts";
import { logError } from "@/lib/logger";
import { requirePermission } from "@/lib/permissions/authorization";
import { getDocumentStorage } from "@/lib/storage/document-storage";
import {
  databaseFailure,
  failureFrom,
  success,
  validationFailure,
  type ActionResult,
} from "@/lib/types/action-result";

const developmentIdSchema = z.uuid();
/** A contract is text: 10 MB leaves room for a logo or a scanned signature. */
const templateLimit = 10 * 1024 * 1024;

async function loadTarget(organizationId: string, developmentId: string) {
  const [row] = await db
    .select({ id: developments.id, storageKey: developments.ctsTemplateStorageKey })
    .from(developments)
    .where(and(eq(developments.id, developmentId), eq(developments.organizationId, organizationId)))
    .limit(1);
  return row ?? null;
}

const removeQuietly = (storageKey: string, developmentId: string) =>
  getDocumentStorage()
    .remove(storageKey)
    .catch((error) =>
      logError("CTS template cleanup failed", error, {
        operation: "development_cts_cleanup",
        developmentId,
      }),
    );

/** Saves the development's Contract to Sell template, replacing the old one. */
export async function saveCtsTemplate(formData: FormData): Promise<ActionResult> {
  const context = await requirePermission("developments.update");

  const parsed = developmentIdSchema.safeParse(formData.get("developmentId"));
  if (!parsed.success) return validationFailure("Couldn't find that development.");
  const file = formData.get("file");
  if (!(file instanceof File) || !file.size)
    return validationFailure("Choose a Word file (.docx).");
  if (file.size > templateLimit) return validationFailure("Templates must be 10 MB or smaller.");
  const body = Buffer.from(await file.arrayBuffer());
  const problem = ctsTemplateError(body);
  if (problem) return validationFailure(problem);

  const development = await loadTarget(context.organizationId, parsed.data);
  if (!development) return failureFrom("NOT_FOUND", "Couldn't find that development.");

  const storageKey = `${context.organizationId}/developments/${development.id}/cts/${randomUUID()}.docx`;
  const name = file.name.slice(0, 255);
  try {
    await getDocumentStorage().put(storageKey, body);
    await db.transaction(async (tx) => {
      await tx
        .update(developments)
        .set({ ctsTemplateStorageKey: storageKey, ctsTemplateName: name, updatedAt: new Date() })
        .where(eq(developments.id, development.id));
      await tx.insert(auditLogs).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        action: "update",
        entityType: "development",
        entityId: development.id,
        oldValues: { ctsTemplateStorageKey: development.storageKey },
        newValues: { ctsTemplateStorageKey: storageKey, ctsTemplateName: name },
      });
    });
  } catch (error) {
    logError("CTS template save failed", error, {
      operation: "development_cts_write",
      developmentId: development.id,
    });
    await removeQuietly(storageKey, development.id);
    return databaseFailure("Couldn't save the template.");
  }

  if (development.storageKey) await removeQuietly(development.storageKey, development.id);
  revalidatePath(`/developments/${development.id}`);
  return success();
}

export async function removeCtsTemplate(developmentId: string): Promise<ActionResult> {
  const context = await requirePermission("developments.update");

  const parsed = developmentIdSchema.safeParse(developmentId);
  if (!parsed.success) return validationFailure("Couldn't find that development.");
  const development = await loadTarget(context.organizationId, parsed.data);
  if (!development?.storageKey) return failureFrom("NOT_FOUND", "There's no template to remove.");

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(developments)
        .set({ ctsTemplateStorageKey: null, ctsTemplateName: null, updatedAt: new Date() })
        .where(eq(developments.id, development.id));
      await tx.insert(auditLogs).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        action: "update",
        entityType: "development",
        entityId: development.id,
        oldValues: { ctsTemplateStorageKey: development.storageKey },
        newValues: { ctsTemplateStorageKey: null },
      });
    });
  } catch (error) {
    logError("CTS template remove failed", error, {
      operation: "development_cts_write",
      developmentId: development.id,
    });
    return databaseFailure("Couldn't remove the template.");
  }

  await removeQuietly(development.storageKey, development.id);
  revalidatePath(`/developments/${development.id}`);
  return success();
}
