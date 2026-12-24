import "server-only";
import { and, desc, eq, ilike, isNull, or } from "drizzle-orm";
import { dealContactMatches } from "@/lib/utils/name-search";
import { db } from "@/db";
import { deals, developments, pipelineStages } from "@/db/schema";
import { requirePermission } from "@/lib/permissions/authorization";
import { hasPermission } from "@/lib/permissions/policy";
import { dealScopeCondition } from "@/lib/permissions/scope";
import { leadNotArchived } from "../lib/lead-not-archived";
import { ctsAvailable, dealHasBill } from "./deal-cts.queries";

/** The billed opportunities whose CTS can be generated now, newest first, for Paperwork's CTS tab. */
export async function listCtsReady(input: { search?: string }) {
  const context = await requirePermission("deals.view");
  // Contracts print billing data: none listed without View billing.
  if (!hasPermission(context, "billing.view")) return [];
  const search = input.search?.trim();
  return db
    .select({
      id: deals.id,
      dealCode: deals.dealCode,
      title: deals.title,
      developmentName: developments.name,
      stageName: pipelineStages.name,
    })
    .from(deals)
    .innerJoin(pipelineStages, eq(deals.stageId, pipelineStages.id))
    .leftJoin(developments, eq(deals.developmentId, developments.id))
    .where(
      and(
        eq(deals.organizationId, context.organizationId),
        isNull(deals.deletedAt),
        dealScopeCondition(context),
        leadNotArchived,
        ctsAvailable,
        dealHasBill,
        search
          ? or(
              ilike(deals.title, `%${search}%`),
              ilike(deals.dealCode, `%${search}%`),
              dealContactMatches(`%${search}%`),
            )
          : undefined,
      ),
    )
    .orderBy(desc(deals.updatedAt))
    .limit(25);
}
