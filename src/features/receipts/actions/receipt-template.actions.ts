"use server";

import { randomUUID } from "node:crypto";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

import { db } from "@/db";
import { auditLogs, organizations } from "@/db/schema";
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

/** A receipt or letter is a page or two of text: 10 MB leaves room for a logo or a signature. */
const templateLimit = 10 * 1024 * 1024;

/** The company's paperwork templates: where each one is kept on the organization. */
const kinds = {
  ar: {
    key: organizations.arTemplateStorageKey,
    keyField: "arTemplateStorageKey",
    nameField: "arTemplateName",
  },
  loi: {
    key: organizations.loiTemplateStorageKey,
    keyField: "loiTemplateStorageKey",
    nameField: "loiTemplateName",
  },
} as const;
type Kind = keyof typeof kinds;

async function currentKey(kind: Kind, organizationId: string) {
  const [row] = await db
    .select({ storageKey: kinds[kind].key })
    .from(organizations)
    .where(eq(organizations.id, organizationId))
    .limit(1);
  return row?.storageKey ?? null;
}

const removeQuietly = (kind: Kind, storageKey: string, organizationId: string) =>
  getDocumentStorage()
    .remove(storageKey)
    .catch((error) =>
      logError("Paperwork template cleanup failed", error, {
        operation: `${kind}_template_cleanup`,
        organizationId,
      }),
    );

async function saveTemplate(kind: Kind, formData: FormData): Promise<ActionResult> {
  const context = await requirePermission("billing.manage");

  const file = formData.get("file");
  if (!(file instanceof File) || !file.size)
    return validationFailure("Choose a Word file (.docx).");
  if (file.size > templateLimit) return validationFailure("Templates must be 10 MB or smaller.");
  const body = Buffer.from(await file.arrayBuffer());
  // The CTS check only compiles the file, so it suits any Word template.
  const problem = ctsTemplateError(body);
  if (problem) return validationFailure(problem);

  const { organizationId } = context;
  const { keyField, nameField } = kinds[kind];
  const storageKey = `${organizationId}/templates/${kind}/${randomUUID()}.docx`;
  const name = file.name.slice(0, 255);
  let previous: string | null;
  try {
    await getDocumentStorage().put(storageKey, body);
    previous = await db.transaction(async (tx) => {
      // Read under a lock, so two uploads at once each remove the file they replaced.
      const [locked] = await tx
        .select({ storageKey: kinds[kind].key })
        .from(organizations)
        .where(eq(organizations.id, organizationId))
        .for("update");
      const replaced = locked?.storageKey ?? null;
      await tx
        .update(organizations)
        .set({ [keyField]: storageKey, [nameField]: name, updatedAt: new Date() })
        .where(eq(organizations.id, organizationId));
      await tx.insert(auditLogs).values({
        organizationId,
        actorUserId: context.userId,
        action: "update",
        entityType: "organization",
        entityId: organizationId,
        oldValues: { [keyField]: replaced },
        newValues: { [keyField]: storageKey, [nameField]: name },
      });
      return replaced;
    });
  } catch (error) {
    logError("Paperwork template save failed", error, {
      operation: `${kind}_template_write`,
      organizationId,
    });
    await removeQuietly(kind, storageKey, organizationId);
    return databaseFailure("Couldn't save the template.");
  }

  if (previous) await removeQuietly(kind, previous, organizationId);
  revalidatePath("/paperwork");
  return success();
}

async function removeTemplate(kind: Kind): Promise<ActionResult> {
  const context = await requirePermission("billing.manage");
  const { organizationId } = context;
  const { keyField, nameField } = kinds[kind];
  const previous = await currentKey(kind, organizationId);
  if (!previous) return failureFrom("NOT_FOUND", "There's no template to remove.");

  try {
    await db.transaction(async (tx) => {
      await tx
        .update(organizations)
        .set({ [keyField]: null, [nameField]: null, updatedAt: new Date() })
        .where(eq(organizations.id, organizationId));
      await tx.insert(auditLogs).values({
        organizationId,
        actorUserId: context.userId,
        action: "update",
        entityType: "organization",
        entityId: organizationId,
        oldValues: { [keyField]: previous },
        newValues: { [keyField]: null },
      });
    });
  } catch (error) {
    logError("Paperwork template remove failed", error, {
      operation: `${kind}_template_write`,
      organizationId,
    });
    return databaseFailure("Couldn't remove the template.");
  }

  await removeQuietly(kind, previous, organizationId);
  revalidatePath("/paperwork");
  return success();
}

/** Saves the company's acknowledgement receipt template, replacing the old one. */
export async function saveArTemplate(formData: FormData): Promise<ActionResult> {
  return saveTemplate("ar", formData);
}

export async function removeArTemplate(): Promise<ActionResult> {
  return removeTemplate("ar");
}

/** Saves the company's letter of intent template, replacing the old one. */
export async function saveLoiTemplate(formData: FormData): Promise<ActionResult> {
  return saveTemplate("loi", formData);
}

export async function removeLoiTemplate(): Promise<ActionResult> {
  return removeTemplate("loi");
}
