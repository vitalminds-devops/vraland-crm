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

/** A development's two contracts: the units' CTS and the Fit-Out Agreement for House improvement. */
const kinds = {
  cts: {
    key: developments.ctsTemplateStorageKey,
    keyField: "ctsTemplateStorageKey",
    nameField: "ctsTemplateName",
    folder: "cts",
  },
  fitOut: {
    key: developments.fitOutTemplateStorageKey,
    keyField: "fitOutTemplateStorageKey",
    nameField: "fitOutTemplateName",
    folder: "fit-out",
  },
} as const;
type Kind = keyof typeof kinds;
const kindOf = (value: unknown): Kind => (value === "fitOut" ? "fitOut" : "cts");

async function loadTarget(organizationId: string, developmentId: string, kind: Kind) {
  const [row] = await db
    .select({ id: developments.id, storageKey: kinds[kind].key })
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

/**
 * Saves one of the development's contract templates (`kind`: the CTS, or the Fit-Out Agreement
 * for House improvement), replacing the old one.
 */
export async function saveCtsTemplate(formData: FormData): Promise<ActionResult> {
  const context = await requirePermission("developments.update");
  const kind = kindOf(formData.get("kind"));
  const { keyField, nameField, folder } = kinds[kind];

  const parsed = developmentIdSchema.safeParse(formData.get("developmentId"));
  if (!parsed.success) return validationFailure("Couldn't find that development.");
  const file = formData.get("file");
  if (!(file instanceof File) || !file.size)
    return validationFailure("Choose a Word file (.docx).");
  if (file.size > templateLimit) return validationFailure("Templates must be 10 MB or smaller.");
  const body = Buffer.from(await file.arrayBuffer());
  const problem = ctsTemplateError(body);
  if (problem) return validationFailure(problem);

  const development = await loadTarget(context.organizationId, parsed.data, kind);
  if (!development) return failureFrom("NOT_FOUND", "Couldn't find that development.");

  const storageKey = `${context.organizationId}/developments/${development.id}/${folder}/${randomUUID()}.docx`;
  const name = file.name.slice(0, 255);
  let previous: string | null;
  try {
    await getDocumentStorage().put(storageKey, body);
    previous = await db.transaction(async (tx) => {
      // Read under a lock, so two uploads at once each remove the file they replaced.
      const [locked] = await tx
        .select({ storageKey: kinds[kind].key })
        .from(developments)
        .where(eq(developments.id, development.id))
        .for("update");
      const replaced = locked?.storageKey ?? null;
      await tx
        .update(developments)
        .set({ [keyField]: storageKey, [nameField]: name, updatedAt: new Date() })
        .where(eq(developments.id, development.id));
      await tx.insert(auditLogs).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        action: "update",
        entityType: "development",
        entityId: development.id,
        oldValues: { [keyField]: replaced },
        newValues: { [keyField]: storageKey, [nameField]: name },
      });
      return replaced;
    });
  } catch (error) {
    logError("CTS template save failed", error, {
      operation: "development_cts_write",
      developmentId: development.id,
    });
    await removeQuietly(storageKey, development.id);
    return databaseFailure("Couldn't save the template.");
  }

  if (previous) await removeQuietly(previous, development.id);
  revalidatePath("/paperwork");
  return success();
}

export async function removeCtsTemplate(
  developmentId: string,
  kindName?: string,
): Promise<ActionResult> {
  const context = await requirePermission("developments.update");
  const kind = kindOf(kindName);
  const { keyField, nameField } = kinds[kind];

  const parsed = developmentIdSchema.safeParse(developmentId);
  if (!parsed.success) return validationFailure("Couldn't find that development.");
  const development = await loadTarget(context.organizationId, parsed.data, kind);
  if (!development?.storageKey) return failureFrom("NOT_FOUND", "There's no template to remove.");

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(developments)
        .set({ [keyField]: null, [nameField]: null, updatedAt: new Date() })
        .where(eq(developments.id, development.id));
      await tx.insert(auditLogs).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        action: "update",
        entityType: "development",
        entityId: development.id,
        oldValues: { [keyField]: development.storageKey },
        newValues: { [keyField]: null },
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
  revalidatePath("/paperwork");
  return success();
}
