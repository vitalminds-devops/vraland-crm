"use server";

import { and, eq } from "drizzle-orm";
import { nextRecordCode } from "@/lib/record-codes";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { activities, auditLogs, developments } from "@/db/schema";
import { requirePermission } from "@/lib/permissions/authorization";
import { buildChangeSet, isEmptyChangeSet } from "@/lib/audit/redact";
import { logError } from "@/lib/logger";
import {
  type ActionResult,
  success,
  failureFrom,
  validationFailureFromZod,
  databaseFailure,
} from "@/lib/types/action-result";
import { ActionErrorCode } from "@/lib/errors";
import { developmentSchema, type DevelopmentInput } from "../schemas/development.schema";

export type DevelopmentActionResult = ActionResult<{ id: string }>;

function writeFailure(error: unknown): DevelopmentActionResult {
  logError("Development write failed", error, {
    operation: "development_write",
  });
  const cause = error instanceof Error && error.cause ? error.cause : error;
  const detail =
    (cause as { detail?: string; message?: string })?.detail ||
    (cause as { message?: string })?.message;
  return databaseFailure(
    process.env.NODE_ENV === "development" && detail
      ? `Couldn't save development: ${detail}`
      : "Couldn't save the development. Try again.",
  );
}

/** Every field a development form saves, so the audit compares all of them. */
const fieldsFor = (value: DevelopmentInput) => ({
  name: value.name,
  description: value.description,
  status: value.status,
  addressLine1: value.addressLine1,
  barangay: value.barangay,
  city: value.city,
  province: value.province,
  postalCode: value.postalCode,
  launchDate: value.launchDate,
  completionDate: value.completionDate,
});
const valuesFor = (value: DevelopmentInput) => ({ ...fieldsFor(value), updatedAt: new Date() });

export async function createDevelopment(input: DevelopmentInput): Promise<DevelopmentActionResult> {
  const context = await requirePermission("developments.create");
  const parsed = developmentSchema.safeParse(input);
  if (!parsed.success) return validationFailureFromZod(parsed.error);
  try {
    const id = await db.transaction(async (tx) => {
      const [record] = await tx
        .insert(developments)
        .values({
          ...valuesFor(parsed.data),
          organizationId: context.organizationId,
          code: await nextRecordCode(tx, context.organizationId, "development"),
        })
        .returning({ id: developments.id });
      await tx.insert(activities).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        activityType: "development.created",
        summary: `${parsed.data.name} was added as a development.`,
        metadata: { developmentId: record.id },
      });
      await tx.insert(auditLogs).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        action: "create",
        entityType: "development",
        entityId: record.id,
        newValues: { name: parsed.data.name, status: parsed.data.status },
      });
      return record.id;
    });
    revalidatePath("/developments");
    return success({ id });
  } catch (error) {
    return writeFailure(error);
  }
}

export async function updateDevelopment(
  id: string,
  input: DevelopmentInput,
): Promise<DevelopmentActionResult> {
  const context = await requirePermission("developments.update");
  const parsed = developmentSchema.safeParse(input);
  if (!parsed.success) return validationFailureFromZod(parsed.error);
  try {
    const found = await db.transaction(async (tx) => {
      const [before] = await tx
        .select({
          name: developments.name,
          description: developments.description,
          status: developments.status,
          addressLine1: developments.addressLine1,
          barangay: developments.barangay,
          city: developments.city,
          province: developments.province,
          postalCode: developments.postalCode,
          launchDate: developments.launchDate,
          completionDate: developments.completionDate,
        })
        .from(developments)
        .where(
          and(eq(developments.id, id), eq(developments.organizationId, context.organizationId)),
        )
        .for("update");
      // Gone, or another organization's: a refusal, not a database error.
      if (!before) return false;
      await tx
        .update(developments)
        .set(valuesFor(parsed.data))
        .where(
          and(eq(developments.id, id), eq(developments.organizationId, context.organizationId)),
        );
      const changes = buildChangeSet(before, fieldsFor(parsed.data));
      // A save that changed nothing is not an event.
      if (isEmptyChangeSet(changes)) return true;
      await tx.insert(activities).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        activityType: "development.updated",
        summary: `${parsed.data.name} was updated.`,
        metadata: { developmentId: id },
      });
      await tx.insert(auditLogs).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        action: "update",
        entityType: "development",
        entityId: id,
        oldValues: changes.oldValues,
        newValues: changes.newValues,
      });
      return true;
    });
    if (!found) return failureFrom(ActionErrorCode.NOT_FOUND, "Couldn't find that development.");
    revalidatePath("/developments");
    revalidatePath(`/developments/${id}`);
    return success({ id });
  } catch (error) {
    return writeFailure(error);
  }
}
