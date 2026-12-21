"use server";

import { and, eq, isNotNull, isNull, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import {
  auditLogs,
  automationEnrollments,
  automationSequences,
  automationSteps,
  campaigns,
  emailTemplates,
  smsTemplates,
} from "@/db/schema";
import { requirePermission } from "@/lib/permissions/authorization";
import { ActionErrorCode, conflict } from "@/lib/errors";
import { logError } from "@/lib/logger";
import {
  type ActionResult,
  databaseFailure,
  failure,
  failureFrom,
  success,
} from "@/lib/types/action-result";

type Result = ActionResult<{ id: string }>;
type Context = { organizationId: string; userId: string };
export type MarketingArchiveKind = "campaign" | "sequence" | "email" | "sms";

const tables = {
  campaign: campaigns,
  sequence: automationSequences,
  email: emailTemplates,
  sms: smsTemplates,
} as const;
const entityTypes = {
  campaign: "campaign",
  sequence: "automation_sequence",
  email: "email_template",
  sms: "sms_template",
} as const;
const listPaths = {
  campaign: "/marketing/campaigns",
  sequence: "/marketing/automations",
  email: "/marketing/email-templates",
  sms: "/marketing/sms-templates",
} as const;
const notFound = {
  campaign: "Campaign not found.",
  sequence: "Follow-up not found.",
  email: "Template not found.",
  sms: "Template not found.",
} as const;

/** Why this live record can't be archived, or null when it can. */
async function archiveBlocker(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  c: Context,
  kind: MarketingArchiveKind,
  id: string,
): Promise<string | null> {
  if (kind === "campaign") {
    const [row] = await tx
      .select({ status: campaigns.status })
      .from(campaigns)
      .where(eq(campaigns.id, id));
    return row && ["running", "completed"].includes(row.status)
      ? "Campaigns that started sending can't be archived."
      : null;
  }
  if (kind === "sequence") {
    const [enrolled] = await tx
      .select({ count: sql<number>`count(*)::int` })
      .from(automationEnrollments)
      .where(eq(automationEnrollments.sequenceId, id));
    return (enrolled?.count ?? 0) > 0 ? "A follow-up with people in it can't be archived." : null;
  }
  const campaignColumn = kind === "email" ? campaigns.emailTemplateId : campaigns.smsTemplateId;
  const stepColumn =
    kind === "email" ? automationSteps.emailTemplateId : automationSteps.smsTemplateId;
  const [campaignUse] = await tx
    .select({ count: sql<number>`count(*)::int` })
    .from(campaigns)
    .where(
      and(
        eq(campaignColumn, id),
        ne(campaigns.status, "completed"),
        isNull(campaigns.archivedAt),
        eq(campaigns.organizationId, c.organizationId),
      ),
    );
  if ((campaignUse?.count ?? 0) > 0) return "Template is used by an unfinished campaign.";
  const [stepUse] = await tx
    .select({ count: sql<number>`count(*)::int` })
    .from(automationSteps)
    .innerJoin(
      automationSequences,
      and(
        eq(automationSteps.sequenceId, automationSequences.id),
        eq(automationSequences.isActive, true),
        isNull(automationSequences.archivedAt),
        eq(automationSequences.organizationId, c.organizationId),
      ),
    )
    .where(eq(stepColumn, id));
  return (stepUse?.count ?? 0) > 0 ? "This template is used by a follow-up." : null;
}

/** Why this archived record can't come back, or null when it can. */
async function restoreBlocker(
  tx: Parameters<Parameters<typeof db.transaction>[0]>[0],
  c: Context,
  kind: MarketingArchiveKind,
  name: string,
): Promise<string | null> {
  if (kind !== "email" && kind !== "sms") return null;
  const table = tables[kind];
  const [taken] = await tx
    .select({ id: table.id })
    .from(table)
    .where(
      and(
        eq(table.organizationId, c.organizationId),
        eq(table.name, name),
        isNull(table.archivedAt),
      ),
    )
    .limit(1);
  return taken ? `Another template is named ${name}.` : null;
}

async function setArchived(
  kind: MarketingArchiveKind,
  id: string,
  archive: boolean,
): Promise<Result> {
  const c = await requirePermission("marketing.delete");
  if (!(kind in tables)) return failureFrom(ActionErrorCode.VALIDATION_ERROR, "Choose a record.");
  if (!z.uuid().safeParse(id).success)
    return failureFrom(ActionErrorCode.NOT_FOUND, notFound[kind]);
  const table = tables[kind];
  try {
    const outcome = await db.transaction(async (tx) => {
      // Locked, so a delivery or enrolment that starts meanwhile sees the final state.
      const [row] = await tx
        .select({ name: table.name })
        .from(table)
        .where(
          and(
            eq(table.id, id),
            eq(table.organizationId, c.organizationId),
            archive ? isNull(table.archivedAt) : isNotNull(table.archivedAt),
          ),
        )
        .for("update");
      if (!row) return { missing: true as const };
      const blocked = archive
        ? await archiveBlocker(tx, c, kind, id)
        : await restoreBlocker(tx, c, kind, row.name);
      if (blocked) return { blocked };
      const archivedAt = archive ? new Date() : null;
      // A restored campaign comes back as a draft, so a past schedule doesn't send it at once.
      const extra = kind === "campaign" && !archive ? { status: "draft", scheduledAt: null } : {};
      await tx
        .update(table)
        .set({ archivedAt, updatedAt: new Date(), ...extra })
        .where(eq(table.id, id));
      await tx.insert(auditLogs).values({
        organizationId: c.organizationId,
        actorUserId: c.userId,
        action: archive ? "archive" : "restore",
        entityType: entityTypes[kind],
        entityId: id,
        oldValues: { name: row.name },
        newValues: { archivedAt: archivedAt?.toISOString() ?? null, ...extra },
      });
      return { done: true as const };
    });
    if ("missing" in outcome) return failureFrom(ActionErrorCode.NOT_FOUND, notFound[kind]);
    if ("blocked" in outcome && outcome.blocked) return failure(conflict(outcome.blocked));
  } catch (error) {
    logError("Marketing archive failed", error, { operation: `${kind}_archive`, archive });
    return databaseFailure(archive ? "Couldn't archive it." : "Couldn't restore it.");
  }
  revalidatePath("/marketing");
  revalidatePath(listPaths[kind]);
  return success({ id });
}

export async function archiveMarketingRecord(kind: MarketingArchiveKind, id: string) {
  return setArchived(kind, id, true);
}

export async function restoreMarketingRecord(kind: MarketingArchiveKind, id: string) {
  return setArchived(kind, id, false);
}
