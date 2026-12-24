import "server-only";
import { z } from "zod";
import { and, asc, count, desc, eq, ilike, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { dealContactMatches } from "@/lib/utils/name-search";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import {
  activities,
  contacts,
  dealAgents,
  dealCommissions,
  dealContacts,
  deals,
  dealStageChangeRequests,
  dealStageHistory,
  developments,
  floors,
  lostReasons,
  pipelineStages,
  properties,
  tasks,
  parkingSlots,
  units,
  users,
} from "@/db/schema";
import { canAccessResource, requirePermission } from "@/lib/permissions/authorization";
import { eligibleAgent, userRoleNames } from "@/features/contacts/lib/assignment";
import { grantedPropertyCondition } from "@/lib/permissions/property-access";
import {
  dataScopeCondition,
  scopedAgentCondition,
  contactScopeCondition,
  dealScopeCondition,
} from "@/lib/permissions/scope";
import { canManageBilling, hasOrganizationWideAccess } from "@/lib/permissions/policy";
import { resolveMoveRole } from "../lib/stage-transitions";
import { dealFirstMonthPaid, dealReservationPaid } from "@/features/billing/lib/deal-payment";
import { leadNotArchived } from "../lib/lead-not-archived";
import { ctsAvailable, dealHasBill, dealValueSplit } from "./deal-cts.queries";
import { isContactsFirstDeal } from "../lib/first-deal";
import { ensurePipelineStages } from "../lib/ensure-pipeline-stages";
import { BOARD_COLUMN_LIMIT } from "../lib/board-limit";

/** Opportunities the user reaches, whatever became of the contact. */
const access = (context: Awaited<ReturnType<typeof requirePermission>>) =>
  dealScopeCondition(context);
const scope = (context: Awaited<ReturnType<typeof requirePermission>>) =>
  and(access(context), leadNotArchived)!;
const fromStage = alias(pipelineStages, "from_stage");
const toStage = alias(pipelineStages, "to_stage");
const brokerUser = alias(users, "broker_user");
const leadCreator = alias(users, "lead_creator");
/** A user's role names, so a card can say who someone is rather than a fixed title. */
const roleNamesOf = userRoleNames;

/** The loss reasons someone marking an opportunity Lost can pick. */
function activeLostReasons(organizationId: string) {
  return db
    .select({ id: lostReasons.id, name: lostReasons.name })
    .from(lostReasons)
    .where(and(eq(lostReasons.organizationId, organizationId), eq(lostReasons.isActive, true)))
    .orderBy(asc(lostReasons.name));
}

export async function getPipelineBoard() {
  const context = await requirePermission("deals.view");
  await ensurePipelineStages(context.organizationId);
  // The newest cards of each stage, so one crowded stage can't make the board load everything.
  const ranked = db
    .select({
      id: deals.id,
      rank: sql<number>`row_number() over (partition by ${deals.stageId} order by ${deals.updatedAt} desc, ${deals.id} desc)`.as(
        "rank",
      ),
    })
    .from(deals)
    .where(
      and(
        eq(deals.organizationId, context.organizationId),
        isNull(deals.deletedAt),
        scope(context),
        // Closed deals drop off the board 90 days after their last change.
        or(eq(deals.status, "open"), sql`${deals.updatedAt} > now() - interval '90 days'`),
      ),
    )
    .as("ranked");
  const [stages, rows] = await Promise.all([
    db
      .select({
        id: pipelineStages.id,
        name: pipelineStages.name,
        slug: pipelineStages.slug,
        position: pipelineStages.position,
        isWonStage: pipelineStages.isWonStage,
        isLostStage: pipelineStages.isLostStage,
        isCancelledStage: pipelineStages.isCancelledStage,
        requiresApproval: pipelineStages.requiresApproval,
      })
      .from(pipelineStages)
      .where(
        and(
          eq(pipelineStages.organizationId, context.organizationId),
          eq(pipelineStages.isActive, true),
        ),
      )
      .orderBy(asc(pipelineStages.position)),
    db
      .select({
        id: deals.id,
        code: deals.dealCode,
        title: deals.title,
        stageId: deals.stageId,
        stageSlug: pipelineStages.slug,
        amount: deals.amount,
        currency: deals.currency,
        probability: deals.probability,
        expectedCloseDate: deals.expectedCloseDate,
        updatedAt: deals.updatedAt,
        propertyTitle: properties.title,
        developmentName: developments.name,
        floorLabel: floors.label,
        unitCode: units.identifier,
        /** The deal's units; a lead's first deal without its own falls back to the units the lead picked. */
        unitCodes: sql<
          string | null
        >`(select string_agg(u.code, ', ' order by u.code) from ${units} u
          where u.id = any(${deals.unitIds})
            or (cardinality(${deals.unitIds}) = 0 and ${isContactsFirstDeal}
              and u.id = any(${contacts.preferredUnitIds})))`,
        /** The deal's parking slot identifiers, such as "P1, P12". */
        parkingCodes: sql<
          string | null
        >`(select string_agg(s.code, ', ' order by s.code) from ${parkingSlots} s
          where s.id = any(${deals.parkingSlotIds}))`,
        agentFirstName: users.firstName,
        agentLastName: users.lastName,
        brokerFirstName: brokerUser.firstName,
        brokerLastName: brokerUser.lastName,
        agentRoleNames: roleNamesOf(users.id),
        brokerRoleNames: roleNamesOf(brokerUser.id),
        agentIsBroker: sql<boolean>`coalesce(${deals.brokerUserId} = ${deals.agentUserId}, false)`,
        creatorFirstName: leadCreator.firstName,
        creatorLastName: leadCreator.lastName,
        creatorRoleNames: roleNamesOf(leadCreator.id),
        contactFirstName: contacts.firstName,
        contactMiddleName: contacts.middleName,
        contactLastName: contacts.lastName,
        nextAction: sql<
          string | null
        >`(select min(${tasks.dueAt})::text from ${tasks} where ${tasks.dealId} = ${deals.id} and ${tasks.status} in ('todo','in_progress') and ${tasks.deletedAt} is null)`,
        reservationPaid: dealReservationPaid,
        firstMonthPaid: dealFirstMonthPaid,
        // Most recent stage history note
        lastStageNote: sql<string | null>`latest_stage.note`,
        pendingApprovalStage: sql<string | null>`(
          SELECT ps.name
          FROM deal_stage_change_requests r
          JOIN pipeline_stages ps ON ps.id = r.to_stage_id
          WHERE r.deal_id = deals.id AND r.status = 'pending'
          LIMIT 1
        )`,
        lastStageChangedAt: sql<string | null>`latest_stage.changed_at::text`,
        // Cancellation reason if deal is cancelled
        cancellationReason: deals.cancellationReason,
      })
      .from(deals)
      .innerJoin(pipelineStages, eq(deals.stageId, pipelineStages.id))
      .leftJoin(properties, eq(deals.propertyId, properties.id))
      .leftJoin(developments, eq(deals.developmentId, developments.id))
      .leftJoin(units, eq(units.id, sql`${deals.unitIds}[1]`))
      .leftJoin(floors, eq(units.floorId, floors.id))
      .leftJoin(users, eq(deals.agentUserId, users.id))
      .leftJoin(
        dealContacts,
        and(eq(dealContacts.dealId, deals.id), eq(dealContacts.isPrimary, true)),
      )
      .leftJoin(contacts, eq(dealContacts.contactId, contacts.id))
      .leftJoin(leadCreator, eq(contacts.createdBy, leadCreator.id))
      .leftJoin(brokerUser, eq(deals.brokerUserId, brokerUser.id))
      // One lookup of the latest stage change, shared by the note and the date.
      .leftJoinLateral(
        sql`(select h.note, h.changed_at from deal_stage_history h
          where h.deal_id = ${deals.id} order by h.changed_at desc limit 1) latest_stage`,
        sql`true`,
      )
      .where(
        and(
          eq(deals.organizationId, context.organizationId),
          inArray(
            deals.id,
            db.select({ id: ranked.id }).from(ranked).where(lte(ranked.rank, BOARD_COLUMN_LIMIT)),
          ),
        ),
      )
      .orderBy(desc(deals.updatedAt), desc(deals.id)),
  ]);

  const userRole = resolveMoveRole(context);

  return {
    stages,
    deals: rows,
    lostReasons: await activeLostReasons(context.organizationId),
    canChangeStage: context.permissions.has("deals.change_stage"),
    canApproveStageChange: context.permissions.has("deals.approve_stage_change"),
    canManageBilling: canManageBilling(context),
    canMoveBack: context.permissions.has("deals.move_back"),
    canCreate: context.permissions.has("deals.create"),
    userRole,
  };
}

export async function getPendingStageApprovals() {
  const context = await requirePermission("deals.view");
  if (!context.permissions.has("deals.approve_stage_change")) return [];
  const requester = alias(users, "requester");
  return db
    .select({
      id: dealStageChangeRequests.id,
      dealId: dealStageChangeRequests.dealId,
      dealTitle: deals.title,
      fromStageName: fromStage.name,
      toStageName: toStage.name,
      reason: dealStageChangeRequests.reason,
      createdAt: dealStageChangeRequests.createdAt,
      requesterFirstName: requester.firstName,
      requesterLastName: requester.lastName,
    })
    .from(dealStageChangeRequests)
    .innerJoin(deals, eq(dealStageChangeRequests.dealId, deals.id))
    .innerJoin(toStage, eq(dealStageChangeRequests.toStageId, toStage.id))
    .leftJoin(fromStage, eq(dealStageChangeRequests.fromStageId, fromStage.id))
    .leftJoin(requester, eq(dealStageChangeRequests.requestedBy, requester.id))
    .where(
      and(
        eq(dealStageChangeRequests.organizationId, context.organizationId),
        eq(dealStageChangeRequests.status, "pending"),
        isNull(deals.deletedAt),
        scope(context),
      ),
    )
    .orderBy(desc(dealStageChangeRequests.createdAt))
    .limit(100);
}

export async function listDeals(input: {
  page: number;
  search?: string;
  stage?: string;
  status?: string;
  /** The list shows 20 a page; an export asks for more. */
  pageSize?: number;
}) {
  const context = await requirePermission("deals.view");
  await ensurePipelineStages(context.organizationId);
  const limit = input.pageSize ?? 20;
  const where = and(
    eq(deals.organizationId, context.organizationId),
    isNull(deals.deletedAt),
    // The stage comes from the address; one that isn't an id filters nothing instead of failing.
    input.stage && z.uuid().safeParse(input.stage).success
      ? eq(deals.stageId, input.stage)
      : undefined,
    input.status ? eq(deals.status, input.status) : undefined,
    input.search
      ? or(
          ilike(deals.title, `%${input.search}%`),
          ilike(deals.dealCode, `%${input.search}%`),
          ilike(developments.name, `%${input.search}%`),
          dealContactMatches(`%${input.search}%`),
        )
      : undefined,
    scope(context),
  );
  const [rows, total, stages] = await Promise.all([
    db
      .select({
        id: deals.id,
        code: deals.dealCode,
        title: deals.title,
        status: deals.status,
        dealType: deals.dealType,
        amount: deals.amount,
        currency: deals.currency,
        probability: deals.probability,
        expectedCloseDate: deals.expectedCloseDate,
        stageName: pipelineStages.name,
        propertyTitle: properties.title,
        developmentName: developments.name,
        floorLabel: floors.label,
        unitCode: units.identifier,
        agentFirstName: users.firstName,
        agentLastName: users.lastName,
      })
      .from(deals)
      .innerJoin(pipelineStages, eq(deals.stageId, pipelineStages.id))
      .leftJoin(properties, eq(deals.propertyId, properties.id))
      .leftJoin(developments, eq(deals.developmentId, developments.id))
      .leftJoin(units, eq(units.id, sql`${deals.unitIds}[1]`))
      .leftJoin(floors, eq(units.floorId, floors.id))
      .leftJoin(users, eq(deals.agentUserId, users.id))
      .where(where)
      // Opportunities updated together (an agent change, the lead-expiry job) share a time; the id
      // keeps their order fixed, so a page never repeats or skips one.
      .orderBy(desc(deals.updatedAt), desc(deals.id))
      .limit(limit)
      .offset((input.page - 1) * limit),
    db
      .select({ value: count() })
      .from(deals)
      .leftJoin(developments, eq(deals.developmentId, developments.id))
      .where(where),
    db
      .select({
        id: pipelineStages.id,
        name: pipelineStages.name,
        slug: pipelineStages.slug,
        isWonStage: pipelineStages.isWonStage,
        isLostStage: pipelineStages.isLostStage,
        isCancelledStage: pipelineStages.isCancelledStage,
        position: pipelineStages.position,
        requiresApproval: pipelineStages.requiresApproval,
      })
      .from(pipelineStages)
      .where(
        and(
          eq(pipelineStages.organizationId, context.organizationId),
          eq(pipelineStages.isActive, true),
        ),
      )
      .orderBy(asc(pipelineStages.position)),
  ]);
  return {
    rows,
    stages,
    total: total[0]?.value ?? 0,
    pages: Math.max(1, Math.ceil((total[0]?.value ?? 0) / limit)),
  };
}

function dealContactScope(context: Awaited<ReturnType<typeof requirePermission>>) {
  return contactScopeCondition(context);
}

export async function getDealOptions() {
  const context = await requirePermission("deals.view");
  await ensurePipelineStages(context.organizationId);
  const contactScope = dealContactScope(context);
  return {
    stages: await db
      .select({
        id: pipelineStages.id,
        name: pipelineStages.name,
        slug: pipelineStages.slug,
        isWonStage: pipelineStages.isWonStage,
        isLostStage: pipelineStages.isLostStage,
        isCancelledStage: pipelineStages.isCancelledStage,
        position: pipelineStages.position,
        requiresApproval: pipelineStages.requiresApproval,
      })
      .from(pipelineStages)
      .where(
        and(
          eq(pipelineStages.organizationId, context.organizationId),
          eq(pipelineStages.isActive, true),
        ),
      )
      .orderBy(asc(pipelineStages.position)),
    properties: await db
      .select({ id: properties.id, title: properties.title })
      .from(properties)
      .where(
        and(
          eq(properties.organizationId, context.organizationId),
          isNull(properties.deletedAt),
          dataScopeCondition(context, {
            organizationId: properties.organizationId,
          }),
          grantedPropertyCondition(context, { propertyId: properties.id }),
        ),
      )
      .orderBy(asc(properties.title))
      .limit(500),
    contacts: await db
      .select({
        id: contacts.id,
        firstName: contacts.firstName,
        lastName: contacts.lastName,
      })
      .from(contacts)
      .where(
        and(
          eq(contacts.organizationId, context.organizationId),
          isNull(contacts.deletedAt),
          contactScope,
        ),
      )
      .orderBy(asc(contacts.lastName))
      .limit(500),
    agents: await db
      .select({
        id: users.id,
        firstName: users.firstName,
        lastName: users.lastName,
      })
      .from(users)
      .where(and(eligibleAgent(context.organizationId), scopedAgentCondition(context)))
      .orderBy(asc(users.lastName)),
    lostReasons: await activeLostReasons(context.organizationId),
  };
}

export async function getDeal(id: string) {
  const context = await requirePermission("deals.view");
  if (!(await canAccessResource(context, { type: "deal", id }))) return null;
  const [record] = await db
    .select({
      deal: deals,
      stageName: pipelineStages.name,
      stageSlug: pipelineStages.slug,
      stageClosed: sql<boolean>`(${pipelineStages.isWonStage} or ${pipelineStages.isLostStage} or ${pipelineStages.isCancelledStage})`,
      developmentName: developments.name,
      propertyTitle: properties.title,
      propertyCode: properties.propertyCode,
      agentFirstName: users.firstName,
      agentLastName: users.lastName,
      brokerFirstName: brokerUser.firstName,
      brokerLastName: brokerUser.lastName,
      lostReasonName: lostReasons.name,
      reservationPaid: dealReservationPaid,
      firstMonthPaid: dealFirstMonthPaid,
      ctsReady: ctsAvailable,
      hasBill: dealHasBill,
    })
    .from(deals)
    .innerJoin(pipelineStages, eq(deals.stageId, pipelineStages.id))
    .leftJoin(properties, eq(deals.propertyId, properties.id))
    .leftJoin(developments, eq(deals.developmentId, developments.id))
    .leftJoin(users, eq(deals.agentUserId, users.id))
    .leftJoin(brokerUser, eq(deals.brokerUserId, brokerUser.id))
    .leftJoin(lostReasons, eq(deals.lostReasonId, lostReasons.id))
    .where(eq(deals.id, id))
    .limit(1);
  if (!record) return null;
  const unitIds = record.deal.unitIds;
  const [unitRows, parkingRows] = await Promise.all([
    unitIds.length
      ? db
          .select({
            id: units.id,
            code: units.identifier,
            status: units.status,
            floorLabel: floors.label,
            // What it was billed at (its own line, not its House improvement), else its own price.
            price: sql<string | null>`coalesce((
              select bill_items.unit_price from bill_items
              join bills on bills.id = bill_items.bill_id
              where bills.deal_id = ${id} and bill_items.unit_id = units.id
                and not bill_items.house_improvement
              limit 1
            ), ${units.price})`,
          })
          .from(units)
          .leftJoin(floors, eq(units.floorId, floors.id))
          .where(inArray(units.id, unitIds))
          .orderBy(asc(units.identifier))
      : [],
    record.deal.parkingSlotIds.length
      ? db
          .select({
            id: parkingSlots.id,
            code: parkingSlots.identifier,
            price: sql<string | null>`coalesce((
              select bill_items.unit_price from bill_items
              join bills on bills.id = bill_items.bill_id
              where bills.deal_id = ${id} and bill_items.parking_slot_id = parking_slots.id limit 1
            ), ${parkingSlots.price})`,
          })
          .from(parkingSlots)
          .where(inArray(parkingSlots.id, record.deal.parkingSlotIds))
          .orderBy(asc(parkingSlots.identifier))
      : [],
  ]);
  const [contactRows, agentRows, history, taskRows, activityRows, commissionRows] =
    await Promise.all([
      db
        .select({
          id: contacts.id,
          firstName: contacts.firstName,
          middleName: contacts.middleName,
          lastName: contacts.lastName,
          role: dealContacts.role,
          isPrimary: dealContacts.isPrimary,
        })
        .from(dealContacts)
        .innerJoin(contacts, eq(dealContacts.contactId, contacts.id))
        .where(eq(dealContacts.dealId, id)),
      db
        .select({
          id: users.id,
          firstName: users.firstName,
          lastName: users.lastName,
          role: dealAgents.role,
        })
        .from(dealAgents)
        .innerJoin(users, eq(dealAgents.userId, users.id))
        .where(eq(dealAgents.dealId, id)),
      db
        .select({
          id: dealStageHistory.id,
          fromName: fromStage.name,
          fromPosition: fromStage.position,
          toName: toStage.name,
          toPosition: toStage.position,
          toIsWon: toStage.isWonStage,
          toIsLost: toStage.isLostStage,
          note: dealStageHistory.note,
          changedAt: dealStageHistory.changedAt,
          firstName: users.firstName,
          lastName: users.lastName,
        })
        .from(dealStageHistory)
        .leftJoin(fromStage, eq(fromStage.id, dealStageHistory.fromStageId))
        .innerJoin(toStage, eq(toStage.id, dealStageHistory.toStageId))
        .leftJoin(users, eq(dealStageHistory.changedBy, users.id))
        .where(eq(dealStageHistory.dealId, id))
        .orderBy(desc(dealStageHistory.changedAt)),
      db
        .select()
        .from(tasks)
        .where(and(eq(tasks.dealId, id), isNull(tasks.deletedAt)))
        .orderBy(asc(tasks.dueAt))
        .limit(20),
      db
        .select()
        .from(activities)
        .where(eq(activities.dealId, id))
        .orderBy(desc(activities.createdAt))
        .limit(30),
      db
        .select({
          id: dealCommissions.id,
          firstName: users.firstName,
          lastName: users.lastName,
          roleName: dealCommissions.roleName,
          rate: dealCommissions.rate,
          amount: dealCommissions.amount,
        })
        .from(dealCommissions)
        .innerJoin(users, eq(dealCommissions.userId, users.id))
        .where(
          and(
            eq(dealCommissions.dealId, id),
            // Only the shares of people they may see: an agent their own, not the team lead's.
            hasOrganizationWideAccess(context) ? undefined : scopedAgentCondition(context),
          ),
        )
        .orderBy(desc(dealCommissions.amount)),
    ]);
  // Without organization-wide access, the recorded total would show others' shares: show the sum
  // of the shares they may see instead, or nothing when they may see none.
  // Before Won (no shares recorded yet) the stored total is everyone's, so it is hidden too.
  const ownCommission = hasOrganizationWideAccess(context)
    ? undefined
    : commissionRows.length
      ? commissionRows.reduce((sum, row) => sum + Number(row.amount), 0).toFixed(2)
      : null;
  return {
    ...record,
    deal:
      ownCommission === undefined
        ? record.deal
        : { ...record.deal, expectedCommission: ownCommission },
    valueSplit: await dealValueSplit(id),
    contacts: contactRows,
    agents: agentRows,
    history,
    tasks: taskRows,
    activities: activityRows,
    commissions: commissionRows,
    units: unitRows,
    parking: parkingRows,
    canCreate: context.permissions.has("deals.create"),
    canUpdate: context.permissions.has("deals.update"),
    canDelete: context.permissions.has("deals.delete"),
    canChangeStage: context.permissions.has("deals.change_stage"),
    canApproveStageChange: context.permissions.has("deals.approve_stage_change"),
    canMoveBack: context.permissions.has("deals.move_back"),
    canReassignAgent: context.permissions.has("deals.reassign_agent"),
    userRole: resolveMoveRole(context),
  };
}

export async function getLostAnalysis() {
  const context = await requirePermission("deals.view");
  const where = and(
    eq(deals.organizationId, context.organizationId),
    eq(deals.status, "lost"),
    isNull(deals.deletedAt),
    // Expired leads have their contact archived; they still count as lost.
    access(context),
  );
  const [summary, reasons, agents, monthly] = await Promise.all([
    db
      .select({
        count: count(),
        value: sql<string>`coalesce(sum(${deals.amount}),0)`,
      })
      .from(deals)
      .where(where),
    db
      .select({
        name: lostReasons.name,
        count: count(),
        value: sql<string>`coalesce(sum(${deals.amount}),0)`,
      })
      .from(deals)
      .leftJoin(lostReasons, eq(deals.lostReasonId, lostReasons.id))
      .where(where)
      .groupBy(lostReasons.name)
      .orderBy(desc(count())),
    db
      .select({
        firstName: users.firstName,
        lastName: users.lastName,
        count: count(),
        value: sql<string>`coalesce(sum(${deals.amount}),0)`,
      })
      .from(deals)
      .leftJoin(users, eq(deals.agentUserId, users.id))
      .where(where)
      .groupBy(users.id)
      .orderBy(desc(count())),
    db
      .select({
        month: sql<string>`to_char(date_trunc('month', ${deals.actualCloseDate}), 'YYYY-MM')`,
        count: count(),
        value: sql<string>`coalesce(sum(${deals.amount}),0)`,
      })
      .from(deals)
      .where(where)
      .groupBy(sql`date_trunc('month', ${deals.actualCloseDate})`)
      .orderBy(sql`date_trunc('month', ${deals.actualCloseDate})`),
  ]);
  return {
    summary: summary[0] ?? { count: 0, value: "0" },
    reasons,
    agents,
    monthly,
  };
}
