import "server-only";

import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { bills, dealContacts, deals, developments, pipelineStages, properties } from "@/db/schema";
import { requirePermission } from "@/lib/permissions/authorization";

/**
 * Every live opportunity of a contact, oldest first: its code, place, the units and parking it
 * bills, and its stage and outcome. The page checks the contact's access first.
 */
export async function listContactOpportunities(contactId: string) {
  const context = await requirePermission("contacts.view");
  return db
    .select({
      id: deals.id,
      code: deals.dealCode,
      stage: pipelineStages.name,
      kind: sql<string>`case when ${pipelineStages.isWonStage} then 'won'
        when ${pipelineStages.isLostStage} then 'lost'
        when ${pipelineStages.isCancelledStage} then 'cancelled' else 'open' end`,
      position: pipelineStages.position,
      development: developments.name,
      property: properties.title,
      // The bill names every unit and parking slot; before a bill there is nothing chosen yet.
      units: bills.itemsLabel,
    })
    .from(deals)
    .innerJoin(
      dealContacts,
      and(eq(dealContacts.dealId, deals.id), eq(dealContacts.contactId, contactId)),
    )
    .innerJoin(pipelineStages, eq(deals.stageId, pipelineStages.id))
    .leftJoin(developments, eq(deals.developmentId, developments.id))
    .leftJoin(properties, eq(deals.propertyId, properties.id))
    .leftJoin(bills, eq(bills.dealId, deals.id))
    .where(and(eq(deals.organizationId, context.organizationId), isNull(deals.deletedAt)))
    .orderBy(asc(deals.createdAt))
    .limit(50);
}
