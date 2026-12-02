"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { notificationReads } from "@/db/schema";
import { logError } from "@/lib/logger";
import { requireAuthorizationContext } from "@/lib/permissions/authorization";
import {
  databaseFailure,
  success,
  validationFailureFromZod,
  type ActionResult,
} from "@/lib/types/action-result";
import { MAX_NOTIFICATIONS } from "../lib/notifications";

const markReadSchema = z.object({
  keys: z.array(z.string().min(1).max(200)).min(1).max(MAX_NOTIFICATIONS),
});

/**
 * Marks the user's own notifications read. Only the user's read markers change, so no audit row
 * is written: nothing anyone else sees is altered.
 */
export async function markNotificationsRead(input: unknown): Promise<ActionResult<null>> {
  const context = await requireAuthorizationContext();
  const parsed = markReadSchema.safeParse(input);
  if (!parsed.success) return validationFailureFromZod(parsed.error);
  try {
    await db
      .insert(notificationReads)
      .values(parsed.data.keys.map((itemKey) => ({ userId: context.userId, itemKey })))
      .onConflictDoNothing();
    revalidatePath("/", "layout");
    return success(null);
  } catch (error) {
    logError("Marking notifications read failed", error, { operation: "notifications_mark_read" });
    return databaseFailure("Couldn't mark the notifications read.");
  }
}
