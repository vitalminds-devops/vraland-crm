"use server";

import { and, eq, isNotNull, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";

import { db } from "@/db";
import { auditLogs, deals, developments, properties, units } from "@/db/schema";
import { ActionErrorCode } from "@/lib/errors/action-error";
import { logError } from "@/lib/logger";
import { requirePermission } from "@/lib/permissions/authorization";
import {
  type ActionResult,
  databaseFailure,
  failureFrom,
  notFoundFailure,
  success,
  validationFailureFromZod,
} from "@/lib/types/action-result";

function refresh() {
  revalidatePath("/developments");
  revalidatePath("/developments/archive");
}

/**
 * Archives a development only when nothing points at it. Properties (archived ones too), units
 * and opportunities block it, so nothing live ever shows an archived development.
 */
export async function archiveDevelopment(developmentId: string): Promise<ActionResult> {
  const context = await requirePermission("developments.delete");
  const parsed = z.uuid().safeParse(developmentId);
  if (!parsed.success) return validationFailureFromZod(parsed.error, "Invalid development.");
  const id = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      // Row lock: new properties, units or deals take a key-share lock on it, so they wait.
      const [development] = await tx
        .select({ name: developments.name, code: developments.code })
        .from(developments)
        .where(
          and(
            eq(developments.id, id),
            eq(developments.organizationId, context.organizationId),
            isNull(developments.archivedAt),
          ),
        )
        .for("update");
      if (!development) return notFoundFailure("Development");

      const blockers = [
        [properties, properties.developmentId, "Remove its properties first, archived ones too."],
        [units, units.developmentId, "Remove its units first."],
        [deals, deals.developmentId, "Opportunities still use it."],
      ] as const;
      for (const [table, column, message] of blockers) {
        const [used] = await tx.select({ id: column }).from(table).where(eq(column, id)).limit(1);
        if (used) return failureFrom(ActionErrorCode.CONFLICT, message);
      }

      const now = new Date();
      await tx
        .update(developments)
        .set({ archivedAt: now, updatedAt: now })
        .where(eq(developments.id, id));
      await tx.insert(auditLogs).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        action: "archive",
        entityType: "development",
        entityId: id,
        oldValues: { name: development.name, code: development.code },
        newValues: { archivedAt: now.toISOString() },
      });
      return success();
    });
    if (result.success) refresh();
    return result;
  } catch (error) {
    logError("Development archive failed", error, {
      operation: "development_archive",
      developmentId: id,
    });
    return databaseFailure("Couldn't archive the development. Try again.");
  }
}

/** Brings an archived development back, unless a live one now uses its code. */
export async function restoreDevelopment(developmentId: string): Promise<ActionResult> {
  const context = await requirePermission("developments.delete");
  const parsed = z.uuid().safeParse(developmentId);
  if (!parsed.success) return validationFailureFromZod(parsed.error, "Invalid development.");
  const id = parsed.data;

  try {
    const result = await db.transaction(async (tx) => {
      const [development] = await tx
        .select({ name: developments.name, code: developments.code })
        .from(developments)
        .where(
          and(
            eq(developments.id, id),
            eq(developments.organizationId, context.organizationId),
            isNotNull(developments.archivedAt),
          ),
        )
        .for("update");
      if (!development) return notFoundFailure("Development");
      const [taken] = await tx
        .select({ id: developments.id })
        .from(developments)
        .where(
          and(
            eq(developments.organizationId, context.organizationId),
            eq(developments.code, development.code),
            isNull(developments.archivedAt),
          ),
        )
        .limit(1);
      if (taken)
        return failureFrom(
          ActionErrorCode.CONFLICT,
          `Another development uses the code ${development.code}.`,
        );
      await tx
        .update(developments)
        .set({ archivedAt: null, updatedAt: new Date() })
        .where(eq(developments.id, id));
      await tx.insert(auditLogs).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        action: "restore",
        entityType: "development",
        entityId: id,
        oldValues: { name: development.name, code: development.code },
        newValues: { archivedAt: null },
      });
      return success();
    });
    if (result.success) {
      refresh();
      revalidatePath(`/developments/${id}`);
    }
    return result;
  } catch (error) {
    logError("Development restore failed", error, {
      operation: "development_restore",
      developmentId: id,
    });
    return databaseFailure("Couldn't restore the development. Try again.");
  }
}
