"use server";

import { eligibleAgent } from "../lib/assignment";
import { nextRecordCode } from "@/lib/record-codes";
import {
  defaultAdminApprovalStatus,
  defaultRequirementStatus,
  requiredDocumentTypes,
  type ContactApprovalStatus,
} from "../lib/contact-options";
import { parseContactCsvRow } from "../lib/contact-csv";
import {
  findDuplicateInSet,
  normalizeContactEmail,
  normalizeContactMobile,
  type DuplicateCandidate,
  type DuplicateMatch,
  type ImportRowResult,
} from "../lib/contact-duplicates";
import { findDuplicateMatch } from "../lib/contact-duplicate-lookup";
import { restoredOwner } from "../lib/restore-owner";
import { parse } from "csv-parse/sync";
import { and, eq, inArray, isNotNull, isNull, or, sql } from "drizzle-orm";
import { z } from "zod";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import {
  activities,
  auditLogs,
  automationEnrollments,
  contactAssignmentHistory,
  contactBrokerHistory,
  contactDocumentRequirements,
  contactNotes,
  contacts,
  dataJobs,
  dealContacts,
  deals,
  developments,
  properties,
  propertyViewings,
  roles,
  tasks,
  units,
  userRoles,
  users,
} from "@/db/schema";
import { canAccessResource, requirePermission } from "@/lib/permissions/authorization";
import { brokerRoleSlugs } from "@/lib/permissions/catalog";
import { hasOrganizationWideAccess } from "@/lib/permissions/policy";
import type { AuthorizationContext } from "@/lib/permissions/policy";
import { scopedAgentCondition, contactScopeCondition } from "@/lib/permissions/scope";
import { InactiveAssigneeError, lockActiveAssignees } from "@/lib/permissions/active-assignees";
import { moveOpenDeals } from "@/features/deals/lib/move-open-deals";
import { enrollByTrigger } from "@/features/marketing/lib/auto-enroll";
import { openDealForApprovedContact } from "@/features/deals/lib/open-deal";
import { buildChangeSet, isEmptyChangeSet } from "@/lib/audit/redact";
import {
  contactSchema,
  contactCreateSchema,
  noteSchema,
  type ContactInput,
} from "../schemas/contact.schema";
import { logError } from "@/lib/logger";
import { writeErrorMessage } from "../lib/contact-write-error";
import {
  databaseFailure,
  failure,
  failureFrom,
  notFoundFailure,
  success,
  validationFailure,
  validationFailureFromZod,
  type ActionResult,
} from "@/lib/types/action-result";
import { ActionErrorCode, conflict, permissionDenied } from "@/lib/errors";
import { spouseFields } from "../lib/spouse";

export type ContactActionResult = ActionResult<{ id: string }>;

export interface ContactErrorDetails {
  duplicate?: VisibleDuplicateMatch;
  lockedContacts?: string[];
  /** Restore needs a new agent: the contact's agent is no longer active. */
  needsAgent?: boolean;
}

/** A duplicate as shown to the caller; `contact` is null when it is outside their access. */
export type VisibleDuplicateMatch = Omit<DuplicateMatch, "contact"> & {
  contact: DuplicateMatch["contact"] | null;
};

async function visibleDuplicate(
  context: AuthorizationContext,
  match: DuplicateMatch,
): Promise<VisibleDuplicateMatch> {
  return (await canAccessResource(context, {
    type: "contact",
    id: match.contact.id,
  }))
    ? match
    : { ...match, contact: null };
}

function describeWriteError(error: unknown): string {
  logError("Contact write failed", error, { operation: "contact_write" });
  const cause = error instanceof Error && error.cause ? error.cause : error;
  const databaseError = cause as {
    code?: string;
    constraint?: string;
    column?: string;
    detail?: string;
    message?: string;
  };
  const specific = writeErrorMessage(databaseError ?? {});
  if (specific) return specific;
  const diagnostic = [
    databaseError?.code && `PostgreSQL ${databaseError.code}`,
    databaseError?.constraint && `constraint: ${databaseError.constraint}`,
    databaseError?.detail || databaseError?.message,
  ]
    .filter(Boolean)
    .join(" — ");
  return process.env.NODE_ENV === "development" && diagnostic
    ? `Couldn't save contact: ${diagnostic}`
    : "Couldn't save contact. Try again.";
}

function contactWriteError(error: unknown): ContactActionResult {
  return databaseFailure(describeWriteError(error));
}

async function validateAssignee(context: AuthorizationContext, userId: string | null) {
  if (!userId) return true;
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        eq(users.id, userId),
        eligibleAgent(context.organizationId),
        scopedAgentCondition(context),
      ),
    )
    .limit(1);
  return Boolean(user);
}

/**
 * Ids a contact points at must belong to this organization: an assignable agent, and a
 * preferred development whose units are the chosen ones. Returns the problem, or null.
 */
async function checkContactReferences(
  context: AuthorizationContext,
  value: Pick<ContactInput, "agentUserId" | "preferredDevelopmentId" | "preferredUnitIds">,
): Promise<string | null> {
  if (!(await validateAssignee(context, value.agentUserId || null)))
    return "Choose someone active to assign it to.";
  const developmentId = value.preferredDevelopmentId || null;
  const unitIds = value.preferredUnitIds ?? [];
  if (developmentId) {
    const [development] = await db
      .select({ id: developments.id })
      .from(developments)
      .where(
        and(
          eq(developments.id, developmentId),
          eq(developments.organizationId, context.organizationId),
          isNull(developments.archivedAt),
        ),
      )
      .limit(1);
    if (!development) return "Select a development from your organization.";
  }
  if (unitIds.length) {
    if (!developmentId) return "Select the development of the chosen units.";
    const found = await db
      .select({ id: units.id })
      .from(units)
      .innerJoin(properties, eq(units.propertyId, properties.id))
      .where(
        and(
          inArray(units.id, unitIds),
          eq(properties.organizationId, context.organizationId),
          or(
            eq(units.developmentId, developmentId),
            and(isNull(units.developmentId), eq(properties.developmentId, developmentId)),
          ),
        ),
      );
    if (found.length !== new Set(unitIds).size) return "Select units from the chosen development.";
  }
  return null;
}

function approvalColumnsFor(context: AuthorizationContext, status?: ContactApprovalStatus) {
  const resolved = status ?? defaultAdminApprovalStatus;
  const approved = resolved === defaultAdminApprovalStatus;
  return {
    approvalStatus: resolved,
    approvedAt: approved ? new Date() : null,
    approvedBy: approved ? context.userId : null,
  };
}

function normalizedLookupColumns(value: {
  email?: string | null;
  mobilePhone1?: string | null;
  mobilePhone2?: string | null;
  mobilePhone3?: string | null;
}) {
  return {
    emailNormalized: normalizeContactEmail(value.email),
    mobilePhoneNormalized1: normalizeContactMobile(value.mobilePhone1),
    mobilePhoneNormalized2: normalizeContactMobile(value.mobilePhone2),
    mobilePhoneNormalized3: normalizeContactMobile(value.mobilePhone3),
  };
}

export type DuplicateCheckResult = ActionResult<{
  match: VisibleDuplicateMatch | null;
}>;

const optionalCheckText = z.string().trim().max(255).nullish();
const duplicateCheckSchema = z.object({
  firstName: z.string().trim().max(120).optional(),
  middleName: optionalCheckText,
  lastName: z.string().trim().max(120).optional(),
  email: optionalCheckText,
  mobilePhone1: optionalCheckText,
  mobilePhone2: optionalCheckText,
  mobilePhone3: optionalCheckText,
  contactId: z.uuid().optional(),
});

export async function checkContactDuplicate(
  raw: z.input<typeof duplicateCheckSchema>,
): Promise<DuplicateCheckResult> {
  let context: AuthorizationContext;
  try {
    context = await requirePermission("contacts.view");
  } catch {
    return failure(permissionDenied("You cannot check for duplicates."));
  }
  const parsed = duplicateCheckSchema.safeParse(raw);
  if (!parsed.success) return validationFailureFromZod(parsed.error);
  const input = parsed.data;
  const match = await findDuplicateMatch(
    context.organizationId,
    {
      firstName: input.firstName ?? "",
      middleName: input.middleName ?? null,
      lastName: input.lastName ?? "",
      email: input.email,
      mobilePhone1: input.mobilePhone1,
      mobilePhone2: input.mobilePhone2,
      mobilePhone3: input.mobilePhone3,
    },
    { excludeContactId: input.contactId },
  );
  return success({
    match: match ? await visibleDuplicate(context, match) : null,
  });
}

type ZodIssueLike = { path: PropertyKey[]; message: string };

function formatCsvRowError(error: { issues: ZodIssueLike[] }): string {
  return error.issues
    .map((issue) => {
      const field = issue.path.map(String).join(".") || "row";
      return `${field}: ${issue.message}`;
    })
    .join("; ");
}

function reviewMessage(
  error: Extract<ReturnType<typeof contactSchema.safeParse>, { success: false }>["error"],
): string {
  const errors = error.flatten().fieldErrors;
  const details = Object.entries(errors)
    .flatMap(([field, messages]) => messages.map((message) => `${field}: ${message}`))
    .join("; ");
  return details ? `Review the highlighted fields: ${details}` : "Review the highlighted fields.";
}

async function insertContact(
  context: AuthorizationContext,
  input: ContactInput,
  creationId: string,
): Promise<ContactActionResult> {
  const parsed = contactCreateSchema.safeParse(input);
  if (!parsed.success) return validationFailureFromZod(parsed.error, reviewMessage(parsed.error));
  const value = parsed.data;
  const existing = await findDuplicateMatch(context.organizationId, value);
  // An email belongs to one contact only; nobody may save a second one.
  if (existing?.kind === "exact")
    return failureFrom(
      ActionErrorCode.DUPLICATE,
      "A contact with this email already exists in your organization.",
      {
        duplicate: await visibleDuplicate(context, existing),
      } satisfies ContactErrorDetails,
    );
  const referenceError = await checkContactReferences(context, value);
  if (referenceError) return validationFailure(referenceError);
  try {
    const id = await db.transaction(async (tx) => {
      const created = await insertContactRow(tx, context, value, undefined, creationId);
      if (!created.success) throw new Error(created.error.message);
      const opened = await openDealForApprovedContact(tx, context, {
        contactId: created.data.id,
        contactName: `${value.firstName} ${value.lastName}`.trim(),
        agentUserId: value.agentUserId || null,
      });
      if (!opened.success) throw new Error(opened.error.message);
      return created.data.id;
    });
    return success({ id });
  } catch (error) {
    if (error instanceof InactiveAssigneeError) return validationFailure(error.message);
    return contactWriteError(error);
  }
}

/** Drizzle transaction handle passed to the import helpers. */
type DbTransaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

const rowFailed = Symbol("rowFailed");

/** Runs one import row in a savepoint, so a failed row rolls back alone instead of aborting the whole import. */
async function inSavepoint<T>(
  tx: DbTransaction,
  run: (sp: DbTransaction) => Promise<ActionResult<T>>,
): Promise<ActionResult<T>> {
  let failed: ActionResult<T> | undefined;
  try {
    return await tx.transaction(async (sp) => {
      const result = await run(sp);
      if (!result.success) {
        failed = result;
        throw rowFailed;
      }
      return result;
    });
  } catch (error) {
    if (error === rowFailed && failed) return failed;
    if (error instanceof InactiveAssigneeError) return validationFailure(error.message);
    throw error;
  }
}

type InsertedContact = {
  id: string;
  contactCode: string;
};

async function insertContactRow(
  tx: DbTransaction,
  context: AuthorizationContext,
  value: ContactInput,
  approvalStatus?: ContactApprovalStatus,
  creationId?: string,
): Promise<ActionResult<InsertedContact>> {
  try {
    let brokerUserId: string | null = null;
    if (value.agentUserId) {
      await lockActiveAssignees(tx, context.organizationId, [value.agentUserId]);
      const [agent] = await tx
        .select({ brokerId: users.brokerId })
        .from(users)
        .where(eq(users.id, value.agentUserId))
        .limit(1);
      brokerUserId = agent?.brokerId ?? value.agentUserId;
      // The agent's lock keeps their broker from changing; now hold the broker too.
      await lockActiveAssignees(tx, context.organizationId, [brokerUserId]);
    }

    const [record] = await tx
      .insert(contacts)
      .values({
        id: creationId,
        organizationId: context.organizationId,
        contactCode: await nextRecordCode(tx, context.organizationId, "contact"),
        firstName: value.firstName,
        middleName: value.middleName,
        lastName: value.lastName,
        companyName: value.companyName,
        birthDate: value.birthDate,
        gender: value.gender,
        civilStatus: value.civilStatus,
        ...spouseFields(value),
        citizenship: value.citizenship,
        landline: value.landline,
        tinNumber: value.tinNumber,
        prcLicenseNumber: value.prcLicenseNumber,
        currentAddressLine1: value.currentAddressLine1,
        currentBarangay: value.currentBarangay,
        currentCity: value.currentCity,
        currentProvince: value.currentProvince,
        currentPostalCode: value.currentPostalCode,
        currentCountry: value.currentCountry,
        email: value.email,
        mobilePhone1: value.mobilePhone1,
        mobilePhone2: value.mobilePhone2,
        mobilePhone3: value.mobilePhone3,
        whatsappNumber: value.whatsappNumber,
        viberNumber: value.viberNumber,
        instagramHandle: value.instagramHandle,
        facebookHandle: value.facebookHandle,
        ...normalizedLookupColumns(value),
        employmentType: value.employmentType,
        annualIncome: value.annualIncome === null ? null : String(value.annualIncome),
        preferredContactMethods: value.preferredContactMethods,
        lifecycleStage: value.lifecycleStage,
        // A CSV leaves an omitted agent or development as "", which a uuid column rejects.
        agentUserId: value.agentUserId || null,
        brokerUserId,
        purchaseType: value.purchaseType,
        financingPreference: value.financingPreference,
        financingPreferenceOther:
          value.financingPreference === "other" ? value.financingPreferenceOther : null,
        bankName: value.financingPreference === "bank_financing" ? value.bankName : null,
        budgetMin: value.budgetMin === null ? null : String(value.budgetMin),
        budgetMax: value.budgetMax === null ? null : String(value.budgetMax),
        preferredDevelopmentId: value.preferredDevelopmentId || null,
        preferredUnitIds: value.preferredUnitIds,
        notes: value.notes,
        marketingConsent: value.marketingConsent,
        consentRecordedAt: value.marketingConsent ? new Date() : null,
        createdBy: context.userId,
        ...approvalColumnsFor(context, approvalStatus),
      })
      .returning({ id: contacts.id, contactCode: contacts.contactCode });
    await enrollByTrigger(tx, {
      organizationId: context.organizationId,
      trigger: "lead_created",
      contactId: record.id,
    });
    if (value.agentUserId)
      await tx.insert(contactAssignmentHistory).values({
        contactId: record.id,
        toUserId: value.agentUserId,
        changedBy: context.userId,
        reason: "Initial assignment",
      });
    await tx.insert(activities).values({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      activityType: "contact.created",
      summary: `${value.firstName} ${value.lastName} was added as a contact.`,
      contactId: record.id,
    });
    await tx
      .insert(contactDocumentRequirements)
      .values(
        requiredDocumentTypes.map((item) => ({
          organizationId: context.organizationId,
          contactId: record.id,
          documentType: item.documentType,
          label: item.label,
          status: defaultRequirementStatus,
        })),
      )
      .onConflictDoNothing({
        target: [contactDocumentRequirements.contactId, contactDocumentRequirements.documentType],
        where: sql`${contactDocumentRequirements.archivedAt} is null`,
      });
    await tx.insert(auditLogs).values({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "create",
      entityType: "contact",
      entityId: record.id,
      newValues: {
        firstName: value.firstName,
        lastName: value.lastName,
        lifecycleStage: value.lifecycleStage,
      },
    });
    return success({ id: record.id, contactCode: record.contactCode });
  } catch (error) {
    if (error instanceof InactiveAssigneeError) throw error;
    return databaseFailure(describeWriteError(error));
  }
}
export async function createContact(
  input: ContactInput,
  creationId: string,
): Promise<ContactActionResult> {
  const context = await requirePermission("contacts.create");
  if (!z.uuid().safeParse(creationId).success)
    return validationFailure("Invalid creation request.");
  // A response can fail after commit. The form keeps this id so its retry reuses the saved contact.
  const savedContact = async () => {
    const [saved] = await db
      .select({ id: contacts.id })
      .from(contacts)
      .where(
        and(
          eq(contacts.id, creationId),
          eq(contacts.organizationId, context.organizationId),
          eq(contacts.createdBy, context.userId),
          isNull(contacts.deletedAt),
        ),
      )
      .limit(1);
    return saved;
  };
  const saved = await savedContact();
  if (saved) return success({ id: saved.id });
  let result = await insertContact(context, input, creationId);
  // Concurrent submissions race on the primary key; the losing transaction has rolled back.
  if (!result.success) {
    const committed = await savedContact();
    if (committed) result = success({ id: committed.id });
  }
  if (result.success) revalidatePath("/contacts");
  return result;
}

const auditMoney = (input: unknown) => {
  if (input === undefined || input === null || input === "") return null;
  return String(input);
};

function contactAuditRow(stored: Record<string, unknown>): Record<string, unknown> {
  return {
    firstName: stored.firstName ?? null,
    middleName: stored.middleName ?? null,
    lastName: stored.lastName ?? null,
    companyName: stored.companyName ?? null,
    birthDate: stored.birthDate ?? null,
    gender: stored.gender ?? null,
    civilStatus: stored.civilStatus ?? null,
    spouseName: stored.spouseName ?? null,
    spouseLastName: stored.spouseLastName ?? null,
    spouseFirstName: stored.spouseFirstName ?? null,
    spouseMiddleName: stored.spouseMiddleName ?? null,
    citizenship: stored.citizenship ?? null,
    landline: stored.landline ?? null,
    tinNumber: stored.tinNumber ?? null,
    prcLicenseNumber: stored.prcLicenseNumber ?? null,
    currentAddressLine1: stored.currentAddressLine1 ?? null,
    currentBarangay: stored.currentBarangay ?? null,
    currentCity: stored.currentCity ?? null,
    currentProvince: stored.currentProvince ?? null,
    currentPostalCode: stored.currentPostalCode ?? null,
    currentCountry: stored.currentCountry ?? null,
    email: stored.email ?? null,
    mobilePhone1: stored.mobilePhone1 ?? null,
    mobilePhone2: stored.mobilePhone2 ?? null,
    mobilePhone3: stored.mobilePhone3 ?? null,
    whatsappNumber: stored.whatsappNumber ?? null,
    viberNumber: stored.viberNumber ?? null,
    instagramHandle: stored.instagramHandle ?? null,
    facebookHandle: stored.facebookHandle ?? null,
    employmentType: stored.employmentType ?? null,
    annualIncome: auditMoney(stored.annualIncome),
    preferredContactMethods: sortMethods(stored.preferredContactMethods),
    lifecycleStage: stored.lifecycleStage ?? null,
    agentUserId: stored.agentUserId ?? null,
    brokerUserId: stored.brokerUserId ?? null,
    purchaseType: stored.purchaseType ?? null,
    financingPreference: stored.financingPreference ?? null,
    financingPreferenceOther: stored.financingPreferenceOther ?? null,
    bankName: stored.bankName ?? null,
    budgetMin: auditMoney(stored.budgetMin),
    budgetMax: auditMoney(stored.budgetMax),
    preferredDevelopmentId: stored.preferredDevelopmentId ?? null,
    preferredUnitIds: sortMethods(stored.preferredUnitIds),
    notes: stored.notes ?? null,
    marketingConsent: Boolean(stored.marketingConsent),
  };
}

function sortMethods(value: unknown): string[] {
  const list = Array.isArray(value)
    ? value
    : typeof value === "string" && value
      ? value.split(",")
      : [];
  return list
    .map((item) => String(item).trim())
    .filter(Boolean)
    .sort();
}

function contactAuditInput(
  value: ContactInput,
  brokerUserId: string | null,
): Record<string, unknown> {
  return {
    firstName: value.firstName,
    middleName: value.middleName ?? null,
    lastName: value.lastName,
    companyName: value.companyName ?? null,
    birthDate: value.birthDate ?? null,
    gender: value.gender ?? null,
    civilStatus: value.civilStatus ?? null,
    ...spouseFields(value),
    citizenship: value.citizenship ?? null,
    landline: value.landline ?? null,
    tinNumber: value.tinNumber ?? null,
    prcLicenseNumber: value.prcLicenseNumber ?? null,
    currentAddressLine1: value.currentAddressLine1 ?? null,
    currentBarangay: value.currentBarangay ?? null,
    currentCity: value.currentCity ?? null,
    currentProvince: value.currentProvince ?? null,
    currentPostalCode: value.currentPostalCode ?? null,
    currentCountry: value.currentCountry ?? null,
    email: value.email ?? null,
    mobilePhone1: value.mobilePhone1 ?? null,
    mobilePhone2: value.mobilePhone2 ?? null,
    mobilePhone3: value.mobilePhone3 ?? null,
    whatsappNumber: value.whatsappNumber ?? null,
    viberNumber: value.viberNumber ?? null,
    instagramHandle: value.instagramHandle ?? null,
    facebookHandle: value.facebookHandle ?? null,
    employmentType: value.employmentType ?? null,
    annualIncome: auditMoney(value.annualIncome),
    preferredContactMethods: sortMethods(value.preferredContactMethods),
    lifecycleStage: value.lifecycleStage ?? null,
    agentUserId: value.agentUserId,
    brokerUserId,
    purchaseType: value.purchaseType ?? null,
    financingPreference: value.financingPreference ?? null,
    financingPreferenceOther:
      value.financingPreference === "other" ? (value.financingPreferenceOther ?? null) : null,
    bankName: value.financingPreference === "bank_financing" ? (value.bankName ?? null) : null,
    budgetMin: auditMoney(value.budgetMin),
    budgetMax: auditMoney(value.budgetMax),
    preferredDevelopmentId: value.preferredDevelopmentId ?? null,
    preferredUnitIds: sortMethods(value.preferredUnitIds),
    notes: value.notes ?? null,
    marketingConsent: Boolean(value.marketingConsent),
  };
}

function contactChanges(
  before: Record<string, unknown>,
  value: ContactInput,
  brokerUserId: string | null,
) {
  return buildChangeSet(contactAuditRow(before), contactAuditInput(value, brokerUserId));
}

export async function updateContact(id: string, input: ContactInput): Promise<ContactActionResult> {
  const context = await requirePermission("contacts.update");
  if (!(await canAccessResource(context, { type: "contact", id })))
    return notFoundFailure("Contact");
  const parsed = contactSchema.safeParse(input);
  if (!parsed.success) return validationFailureFromZod(parsed.error, reviewMessage(parsed.error));
  const [existing] = await db
    .select({
      agentUserId: contacts.agentUserId,
    })
    .from(contacts)
    .where(and(eq(contacts.id, id), eq(contacts.organizationId, context.organizationId)))
    .limit(1);
  if (!existing) return notFoundFailure("Contact");
  // A blank Agent keeps the current one; editing never unassigns a contact.
  const value = { ...parsed.data, agentUserId: parsed.data.agentUserId || existing.agentUserId };
  const duplicate = await findDuplicateMatch(context.organizationId, value, {
    excludeContactId: id,
  });
  if (duplicate?.kind === "exact")
    return failureFrom(ActionErrorCode.DUPLICATE, "Another contact already has this email.", {
      duplicate: await visibleDuplicate(context, duplicate),
    } satisfies ContactErrorDetails);
  if (
    value.agentUserId !== existing.agentUserId &&
    !context.permissions.has("contacts.reassign_broker")
  )
    return failure(permissionDenied("You don't have permission to reassign this contact."));
  if (
    existing.agentUserId !== value.agentUserId &&
    !(await validateAssignee(context, value.agentUserId))
  )
    return validationFailure("Choose someone active to assign it to.");
  const referenceError = await checkContactReferences(context, {
    // An unchanged agent is kept even if they no longer qualify as a new pick.
    agentUserId: existing.agentUserId === value.agentUserId ? "" : value.agentUserId,
    preferredDevelopmentId: value.preferredDevelopmentId,
    preferredUnitIds: value.preferredUnitIds,
  });
  if (referenceError) return validationFailure(referenceError);
  try {
    await db.transaction(async (tx) => {
      const [before] = await tx
        .select()
        .from(contacts)
        .where(and(eq(contacts.id, id), eq(contacts.organizationId, context.organizationId)))
        .limit(1);
      if (!before) throw new Error("Contact not found");

      let brokerUserId = before.brokerUserId;
      if (value.agentUserId && value.agentUserId !== before.agentUserId) {
        await lockActiveAssignees(tx, context.organizationId, [value.agentUserId]);
        const [agent] = await tx
          .select({ brokerId: users.brokerId })
          .from(users)
          .where(eq(users.id, value.agentUserId))
          .limit(1);
        brokerUserId = agent?.brokerId ?? value.agentUserId;
        if (brokerUserId !== before.brokerUserId)
          await lockActiveAssignees(tx, context.organizationId, [brokerUserId]);
      }

      await tx
        .update(contacts)
        .set({
          firstName: value.firstName,
          middleName: value.middleName,
          lastName: value.lastName,
          companyName: value.companyName,
          birthDate: value.birthDate,
          gender: value.gender,
          civilStatus: value.civilStatus,
          ...spouseFields(value),
          citizenship: value.citizenship,
          landline: value.landline,
          tinNumber: value.tinNumber,
          prcLicenseNumber: value.prcLicenseNumber,
          currentAddressLine1: value.currentAddressLine1,
          currentBarangay: value.currentBarangay,
          currentCity: value.currentCity,
          currentProvince: value.currentProvince,
          currentPostalCode: value.currentPostalCode,
          currentCountry: value.currentCountry,
          email: value.email,
          mobilePhone1: value.mobilePhone1,
          mobilePhone2: value.mobilePhone2,
          mobilePhone3: value.mobilePhone3,
          whatsappNumber: value.whatsappNumber,
          viberNumber: value.viberNumber,
          instagramHandle: value.instagramHandle,
          facebookHandle: value.facebookHandle,
          ...normalizedLookupColumns(value),
          employmentType: value.employmentType,
          annualIncome: value.annualIncome === null ? null : String(value.annualIncome),
          preferredContactMethods: value.preferredContactMethods,
          lifecycleStage: value.lifecycleStage,
          agentUserId: value.agentUserId,
          brokerUserId,
          purchaseType: value.purchaseType,
          financingPreference: value.financingPreference,
          financingPreferenceOther:
            value.financingPreference === "other" ? value.financingPreferenceOther : null,
          bankName: value.financingPreference === "bank_financing" ? value.bankName : null,
          budgetMin: value.budgetMin === null ? null : String(value.budgetMin),
          budgetMax: value.budgetMax === null ? null : String(value.budgetMax),
          preferredDevelopmentId: value.preferredDevelopmentId,
          preferredUnitIds: value.preferredUnitIds,
          notes: value.notes,
          marketingConsent: value.marketingConsent,
          consentRecordedAt:
            value.marketingConsent && !before.marketingConsent
              ? new Date()
              : before.consentRecordedAt,
          updatedAt: new Date(),
        })
        .where(and(eq(contacts.id, id), eq(contacts.organizationId, context.organizationId)));
      if (before.agentUserId !== value.agentUserId) {
        await tx.insert(contactAssignmentHistory).values({
          contactId: id,
          fromUserId: before.agentUserId,
          toUserId: value.agentUserId,
          changedBy: context.userId,
          reason: "Contact updated",
        });
        await moveOpenDeals(tx, {
          organizationId: context.organizationId,
          actorUserId: context.userId,
          contactId: id,
          agentUserId: value.agentUserId || null,
          brokerUserId,
        });
      }
      if (before.brokerUserId !== brokerUserId && brokerUserId) {
        await tx.insert(contactBrokerHistory).values({
          contactId: id,
          fromBrokerUserId: before.brokerUserId,
          toBrokerUserId: brokerUserId,
          changedBy: context.userId,
          reason: "Reassigned",
          changedAt: new Date(),
        });
      }
      await tx.insert(activities).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        activityType: "contact.updated",
        summary: `${value.firstName} ${value.lastName} was updated.`,
        contactId: id,
      });
      const changes = contactChanges(before, value, brokerUserId);
      if (!isEmptyChangeSet(changes))
        await tx.insert(auditLogs).values({
          organizationId: context.organizationId,
          actorUserId: context.userId,
          action: "update",
          entityType: "contact",
          entityId: id,
          oldValues: changes.oldValues,
          newValues: changes.newValues,
        });
    });
    revalidatePath(`/contacts/${id}`);
    revalidatePath("/contacts");
    return success({ id });
  } catch (error) {
    if (error instanceof InactiveAssigneeError) return validationFailure(error.message);
    return contactWriteError(error);
  }
}

export async function archiveContact(id: string): Promise<ContactActionResult> {
  let context: AuthorizationContext;
  try {
    context = await requirePermission("contacts.delete");
  } catch {
    return failure(permissionDenied("You can't archive contacts."));
  }
  if (!(await canAccessResource(context, { type: "contact", id })))
    return notFoundFailure("Contact");
  try {
    const archived = await db.transaction(async (tx) => {
      const [before] = await tx
        .select({
          id: contacts.id,
          firstName: contacts.firstName,
          lastName: contacts.lastName,
          deletedAt: contacts.deletedAt,
        })
        .from(contacts)
        .where(and(eq(contacts.id, id), eq(contacts.organizationId, context.organizationId)))
        .limit(1);
      if (!before || before.deletedAt) return null;
      // Archiving hides the contact's deals, so a deal holding inventory or money would be stranded.
      const [holding] = await tx
        .select({ code: deals.dealCode })
        .from(dealContacts)
        .innerJoin(deals, eq(dealContacts.dealId, deals.id))
        .where(
          and(
            eq(dealContacts.contactId, id),
            eq(dealContacts.isPrimary, true),
            isNull(deals.deletedAt),
            inArray(deals.status, ["open", "won"]),
            sql`(cardinality(${deals.unitIds}) > 0 or cardinality(${deals.parkingSlotIds}) > 0
              or exists (select 1 from "bills" b join "payments" p on p."bill_id" = b."id" where b."deal_id" = ${deals.id} and p."deleted_at" is null)
              or exists (select 1 from "acknowledgement_receipts" ar where ar."deal_id" = ${deals.id} and ar."payment_id" is null and ar."voided_at" is null))`,
          ),
        )
        .limit(1);
      if (holding) return { blocked: holding.code };
      await tx
        .update(contacts)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(
          and(
            eq(contacts.id, id),
            eq(contacts.organizationId, context.organizationId),
            isNull(contacts.deletedAt),
          ),
        );
      // Nobody works an archived contact: close its open tasks and stop its sequences.
      await tx
        .update(tasks)
        .set({ status: "cancelled", updatedAt: new Date() })
        .where(and(eq(tasks.contactId, id), inArray(tasks.status, ["todo", "in_progress"])));
      await tx
        .update(automationEnrollments)
        .set({ status: "cancelled", completedAt: new Date() })
        .where(
          and(eq(automationEnrollments.contactId, id), eq(automationEnrollments.status, "active")),
        );
      // Their upcoming viewings would otherwise keep holding the agent's time.
      await tx
        .update(propertyViewings)
        .set({ status: "cancelled", updatedAt: new Date() })
        .where(
          and(
            eq(propertyViewings.contactId, id),
            inArray(propertyViewings.status, ["scheduled", "confirmed"]),
            sql`exists (select 1 from "calendar_events" e where e."id" = ${propertyViewings.eventId} and e."start_at" >= now() and e."archived_at" is null)`,
          ),
        );
      await tx.insert(activities).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        activityType: "contact.archived",
        summary: `${before.firstName} ${before.lastName} was archived.`,
        contactId: id,
      });
      await tx.insert(auditLogs).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        action: "delete",
        entityType: "contact",
        entityId: id,
        oldValues: { deletedAt: null },
        newValues: { deletedAt: new Date().toISOString() },
      });
      return true;
    });
    if (!archived) return failure(conflict("Contact was already archived."));
    if (archived !== true)
      return failure(
        conflict(
          `Cannot archive this contact: opportunity ${archived.blocked} has selected units, parking slots, payments or a waiting AR. Review it in Sales pipeline first.`,
        ),
      );
    revalidatePath("/contacts");
    revalidatePath("/contacts/archive");
    revalidatePath(`/contacts/${id}`);
    return success({ id });
  } catch (error) {
    return contactWriteError(error);
  }
}

/**
 * Reverse `archiveContact` by clearing `deleted_at` and logging the change. When its agent is no
 * longer active, `newAgentId` names who takes it over.
 */
export async function restoreContact(
  id: string,
  newAgentId?: string,
): Promise<ContactActionResult> {
  let context: AuthorizationContext;
  try {
    context = await requirePermission("contacts.delete");
  } catch {
    return failure(permissionDenied("You can't restore contacts."));
  }
  if (newAgentId !== undefined) {
    if (!z.uuid().safeParse(newAgentId).success) return validationFailure("Choose someone.");
    if (!context.permissions.has("contacts.reassign_broker"))
      return failure(permissionDenied("You don't have permission to reassign this contact."));
    if (!(await validateAssignee(context, newAgentId)))
      return validationFailure("Choose someone active to assign it to.");
  }
  const scope = hasOrganizationWideAccess(context) ? undefined : contactScopeCondition(context);
  try {
    const restored = await db.transaction(async (tx) => {
      const [before] = await tx
        .select({
          id: contacts.id,
          firstName: contacts.firstName,
          lastName: contacts.lastName,
          deletedAt: contacts.deletedAt,
          expiredAt: contacts.expiredAt,
          middleName: contacts.middleName,
          email: contacts.email,
          mobilePhone1: contacts.mobilePhone1,
          mobilePhone2: contacts.mobilePhone2,
          mobilePhone3: contacts.mobilePhone3,
          agentUserId: contacts.agentUserId,
          brokerUserId: contacts.brokerUserId,
        })
        .from(contacts)
        .where(and(eq(contacts.id, id), eq(contacts.organizationId, context.organizationId), scope))
        .limit(1);
      if (!before || !before.deletedAt) return null;
      if (before.expiredAt) return "expired" as const;
      // The email or mobile may have gone to a new contact while this one was archived.
      const duplicate = await findDuplicateMatch(context.organizationId, before, {
        excludeContactId: id,
      });
      if (duplicate?.kind === "exact") return duplicate;
      const owner = await restoredOwner(tx, {
        organizationId: context.organizationId,
        actorUserId: context.userId,
        contactId: id,
        agentUserId: before.agentUserId,
        brokerUserId: before.brokerUserId,
        newAgentId,
      });
      if (!owner) return "needs_agent" as const;
      await tx
        .update(contacts)
        .set({ deletedAt: null, ...owner, updatedAt: new Date() })
        .where(
          and(
            eq(contacts.id, id),
            eq(contacts.organizationId, context.organizationId),
            isNotNull(contacts.deletedAt),
          ),
        );
      await tx.insert(activities).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        activityType: "contact.restored",
        summary: `${before.firstName} ${before.lastName} was restored.`,
        contactId: id,
      });
      await tx.insert(auditLogs).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        action: "update",
        entityType: "contact",
        entityId: id,
        ...buildChangeSet(
          {
            deletedAt: before.deletedAt.toISOString(),
            agentUserId: before.agentUserId,
            brokerUserId: before.brokerUserId,
          },
          { deletedAt: null, ...owner },
        ),
      });
      return true;
    });
    if (!restored) return failure(conflict("Contact is not archived."));
    if (restored === "expired") return failure(conflict("Expired lead. Add it as a new contact."));
    if (restored === "needs_agent")
      return validationFailure(
        "The person it was assigned to is no longer active. Choose who takes it over.",
        {
          needsAgent: true,
        } satisfies ContactErrorDetails,
      );
    if (restored !== true)
      return failureFrom(
        ActionErrorCode.DUPLICATE,
        restored.reason === "email"
          ? "Another contact now uses this email. Merge or edit it before restoring."
          : "Another contact now uses this mobile number. Merge or edit it before restoring.",
        { duplicate: await visibleDuplicate(context, restored) } satisfies ContactErrorDetails,
      );
    revalidatePath("/contacts");
    revalidatePath("/contacts/archive");
    revalidatePath(`/contacts/${id}`);
    return success({ id });
  } catch (error) {
    if (error instanceof InactiveAssigneeError) return validationFailure(error.message);
    return contactWriteError(error);
  }
}

export async function addContactNote(input: {
  contactId: string;
  note: string;
  isPinned: boolean;
}): Promise<ContactActionResult> {
  const context = await requirePermission("contacts.update");
  const parsed = noteSchema.safeParse(input);
  if (
    !parsed.success ||
    !(await canAccessResource(context, {
      type: "contact",
      id: input.contactId,
    }))
  )
    return validationFailure("Couldn't save the note.");
  await db.transaction(async (tx) => {
    const [note] = await tx
      .insert(contactNotes)
      .values({
        contactId: parsed.data.contactId,
        authorUserId: context.userId,
        note: parsed.data.note,
        isPinned: parsed.data.isPinned,
      })
      .returning({ id: contactNotes.id });
    await tx.insert(auditLogs).values({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      action: "create",
      entityType: "contact_note",
      entityId: note.id,
      newValues: {
        contactId: parsed.data.contactId,
        isPinned: parsed.data.isPinned,
        characters: parsed.data.note.length,
      },
    });
    await tx.insert(activities).values({
      organizationId: context.organizationId,
      actorUserId: context.userId,
      activityType: "contact.note_added",
      summary: "A note was added to the contact.",
      contactId: parsed.data.contactId,
    });
  });
  revalidatePath(`/contacts/${parsed.data.contactId}`);
  return success({ id: parsed.data.contactId });
}

export type ContactImportSummary = {
  created: number;
  skipped: number;
  flagged: number;
  invalid: number;
  total: number;
  rows: ImportRowResult[];
};

export type ContactImportResult = ActionResult<{
  message: string;
  summary: ContactImportSummary;
}>;

export interface ContactImportErrorDetails {
  summary: ContactImportSummary;
}

export async function importContactsCsv(formData: FormData): Promise<ContactImportResult> {
  let context: AuthorizationContext;
  try {
    context = await requirePermission("contacts.import");
  } catch {
    return failure(
      permissionDenied(
        "You don't have permission to import contacts. Ask an Administrator for the Import contacts permission.",
      ),
    );
  }
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0 || file.size > 2_000_000)
    return validationFailure("Choose a CSV file smaller than 2 MB.");
  let rows: Record<string, string>[];
  try {
    rows = parse(await file.text(), {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      bom: true,
    });
  } catch {
    return validationFailure("Couldn't read the CSV. Check its format.");
  }
  if (rows.length === 0) return validationFailure("The CSV has no data rows to import.");
  if (rows.length > 1000) return validationFailure("Imports are limited to 1,000 rows.");
  try {
    return await runImport(context, rows);
  } catch (error) {
    logError("Contact import failed", error, { operation: "contact_import" });
    return databaseFailure(
      "Couldn't complete the import because of a server error. Try again or contact an administrator.",
    );
  }
}

async function runImport(
  context: AuthorizationContext,
  rows: Record<string, string>[],
): Promise<ContactImportResult> {
  const [job] = await db
    .insert(dataJobs)
    .values({
      organizationId: context.organizationId,
      jobType: "import",
      entityType: "contacts",
      status: "processing",
      rowCount: rows.length,
      requestedBy: context.userId,
      startedAt: new Date(),
    })
    .returning();

  const summary: ContactImportSummary = {
    created: 0,
    skipped: 0,
    flagged: 0,
    invalid: 0,
    total: rows.length,
    rows: [],
  };
  const seen: DuplicateCandidate[] = [];

  try {
    await db.transaction(async (tx) => {
      for (let index = 0; index < rows.length; index++) {
        const rowNumber = index + 1;
        const parsed = parseContactCsvRow(rows[index]);
        if (!parsed.success) {
          summary.invalid++;
          summary.rows.push({
            row: rowNumber,
            status: "flagged",
            reason: formatCsvRowError(parsed.error),
          });
          continue;
        }
        // Every contact is approved on save, so its deal opens; a CSV approval column is ignored.
        const value = parsed.data;
        // CSV ids are typed by hand: never trust them to be in this organization.
        const referenceError = await checkContactReferences(context, value);
        if (referenceError) {
          summary.invalid++;
          summary.rows.push({ row: rowNumber, status: "flagged", reason: referenceError });
          continue;
        }

        const inFile = findDuplicateInSet(seen, value);
        const match = inFile ?? (await findDuplicateMatch(context.organizationId, value));

        // An email belongs to one contact only, so a matching row is never imported.
        if (match?.kind === "exact") {
          const reachable =
            Boolean(inFile) ||
            (await canAccessResource(context, { type: "contact", id: match.contact.id }));
          const field = match.reason === "email" ? "email" : "mobile number";
          summary.skipped++;
          // Out-of-scope matches stay anonymous: no code or id.
          summary.rows.push(
            reachable
              ? {
                  row: rowNumber,
                  status: "skipped",
                  reason: inFile
                    ? `Same ${field} as an earlier row in this file.`
                    : `This ${field} is already on ${match.contact.contactCode}.`,
                  contactId: inFile ? undefined : match.contact.id,
                }
              : {
                  row: rowNumber,
                  status: "skipped",
                  reason: `This ${field} is already on a contact outside your access.`,
                },
          );
          continue;
        }

        const created = await inSavepoint(tx, async (sp) => {
          const inserted = await insertContactRow(sp, context, value);
          if (inserted.success) {
            const opened = await openDealForApprovedContact(sp, context, {
              contactId: inserted.data.id,
              contactName: `${value.firstName} ${value.lastName}`.trim(),
              agentUserId: value.agentUserId || null,
            });
            // Returned, not thrown, so only this row's savepoint rolls back.
            if (!opened.success) return databaseFailure(opened.error.message);
          }
          return inserted;
        });
        if (!created.success) {
          summary.flagged++;
          summary.rows.push({
            row: rowNumber,
            status: "flagged",
            reason: created.error.message,
          });
          continue;
        }
        summary.created++;
        summary.rows.push({
          row: rowNumber,
          status: "created",
          reason:
            match?.kind === "possible"
              ? `Created, but ${match.contact.contactCode} has the same ${match.reason === "mobile" ? "mobile number" : "name"}.`
              : `Created contact ${created.data.contactCode}.`,
          contactId: created.data.id,
        });
        if (match?.kind === "possible") summary.flagged++;
        seen.push({
          id: created.data.id,
          contactCode: created.data.contactCode,
          firstName: value.firstName,
          lastName: value.lastName,
          email: value.email,
          mobilePhone1: value.mobilePhone1,
          mobilePhone2: value.mobilePhone2,
          mobilePhone3: value.mobilePhone3,
        });
      }
    });
  } catch (error) {
    // Nothing was saved; close the job so it does not sit at "processing".
    await db
      .update(dataJobs)
      .set({ status: "failed", completedAt: new Date() })
      .where(eq(dataJobs.id, job.id));
    logError("Contact import failed", error, { operation: "contact_import" });
    return databaseFailure("Couldn't complete the import. Nothing was saved.");
  }

  await db
    .update(dataJobs)
    .set({
      status: "completed",
      successCount: summary.created,
      failureCount: summary.skipped + summary.flagged + summary.invalid,
      completedAt: new Date(),
    })
    .where(eq(dataJobs.id, job.id));

  if (summary.created > 0) revalidatePath("/contacts");

  const problems = summary.skipped + summary.flagged + summary.invalid;
  const message =
    `Imported ${summary.created} contact(s); ` +
    `${summary.skipped} duplicate(s) not imported, ${summary.flagged} flagged, ${summary.invalid} invalid.`;
  if (problems < rows.length) return success({ message, summary });
  return failureFrom(ActionErrorCode.VALIDATION_ERROR, message, {
    summary,
  } satisfies ContactImportErrorDetails);
}

export type ReassignContactBrokerResult = ActionResult<{
  message: string;
  reassignedCount: number;
  skippedCount: number;
}>;

/** Rolls the reassignment back when a selected contact has a won sale and there is no override. */
class WonSalesLocked extends Error {
  constructor(readonly lockedContacts: string[]) {
    super("Contacts with won sales");
  }
}

export async function reassignContactBroker(input: unknown): Promise<ReassignContactBrokerResult> {
  const context = await requirePermission("contacts.reassign_broker");
  if (!hasOrganizationWideAccess(context)) {
    return failure(permissionDenied('Reassigning team leads needs "See all records".'));
  }

  const parsed = z
    .object({
      contactIds: z.array(z.uuid()).min(1).max(500),
      toBrokerUserId: z.uuid(),
      reason: z.string().trim().min(1).max(1000),
      overrideClosedWon: z.boolean().optional(),
    })
    .safeParse(input);
  if (!parsed.success)
    return validationFailureFromZod(
      parsed.error,
      "Select contacts and a team lead, and give a reason.",
    );
  const { contactIds, toBrokerUserId, reason, overrideClosedWon } = parsed.data;

  // Check if user is super admin for override
  const isSuperAdmin = context.roles.some((r) => r === "super-administrator");
  if (overrideClosedWon && !isSuperAdmin) {
    return failure(
      permissionDenied("Only super administrators can override the lock on won sales."),
    );
  }

  const [targetBroker] = await db
    .select({ id: users.id })
    .from(users)
    .innerJoin(userRoles, eq(userRoles.userId, users.id))
    .innerJoin(
      roles,
      and(eq(userRoles.roleId, roles.id), eq(roles.organizationId, context.organizationId)),
    )
    .where(
      and(
        eq(users.id, toBrokerUserId),
        eq(users.organizationId, context.organizationId),
        eq(users.status, "active"),
        isNull(users.deletedAt),
        inArray(roles.slug, [...brokerRoleSlugs]),
      ),
    )
    .limit(1);
  if (!targetBroker) return validationFailure("Select an active team lead in your organization.");

  const changedBy = context.userId;

  let result: { reassignedCount: number; skippedCount: number; lockedContacts: string[] };
  try {
    result = await db.transaction(async (tx) => {
      await lockActiveAssignees(tx, context.organizationId, [toBrokerUserId]);
      // Lock the contacts' deals first, so none can be won between the check and the move.
      const dealRows = await tx
        .select({ contactId: dealContacts.contactId, status: deals.status })
        .from(dealContacts)
        .innerJoin(deals, eq(dealContacts.dealId, deals.id))
        .where(
          and(
            inArray(dealContacts.contactId, contactIds),
            eq(deals.organizationId, context.organizationId),
            isNull(deals.deletedAt),
          ),
        )
        .for("share", { of: deals });
      const lockedContacts = [
        ...new Set(dealRows.filter((row) => row.status === "won").map((row) => row.contactId)),
      ];
      if (!overrideClosedWon && lockedContacts.length) throw new WonSalesLocked(lockedContacts);

      const current = await tx
        .select({ id: contacts.id, brokerUserId: contacts.brokerUserId })
        .from(contacts)
        .where(
          and(
            inArray(contacts.id, contactIds),
            eq(contacts.organizationId, context.organizationId),
          ),
        )
        .for("update");

      let reassignedCount = 0;
      let skippedCount = 0;
      for (const contact of current) {
        // Already on the target broker, or no broker at all (the CHECK constraint forbids that).
        if (contact.brokerUserId === toBrokerUserId || !contact.brokerUserId) {
          skippedCount++;
          continue;
        }
        await tx
          .update(contacts)
          .set({ brokerUserId: toBrokerUserId })
          .where(
            and(eq(contacts.id, contact.id), eq(contacts.organizationId, context.organizationId)),
          );
        await tx.insert(contactBrokerHistory).values({
          contactId: contact.id,
          fromBrokerUserId: contact.brokerUserId,
          toBrokerUserId,
          changedBy,
          reason,
          changedAt: new Date(),
        });
        await moveOpenDeals(tx, {
          organizationId: context.organizationId,
          actorUserId: changedBy,
          contactId: contact.id,
          brokerUserId: toBrokerUserId,
        });
        if (lockedContacts.includes(contact.id))
          await tx.insert(auditLogs).values({
            organizationId: context.organizationId,
            actorUserId: changedBy,
            action: "CONTACT_BROKER_OVERRIDE",
            entityType: "contact",
            entityId: contact.id,
            newValues: { reason },
            ipAddress: null,
            userAgent: null,
          });
        reassignedCount++;
      }
      return { reassignedCount, skippedCount, lockedContacts };
    });
  } catch (error) {
    if (error instanceof InactiveAssigneeError) return validationFailure(error.message);
    if (!(error instanceof WonSalesLocked)) throw error;
    return failureFrom(
      ActionErrorCode.CONFLICT,
      `${error.lockedContacts.length} contact(s) have won sales and cannot be reassigned. A super administrator can override this.`,
      { lockedContacts: error.lockedContacts } satisfies ContactErrorDetails,
    );
  }

  revalidatePath("/contacts");
  revalidatePath("/deals/[id]", "page");

  const overrideMessage = overrideClosedWon
    ? ` (with the won-sales override for ${result.lockedContacts.length} contact(s))`
    : "";

  const skipMessage =
    result.skippedCount > 0
      ? ` ${result.skippedCount} contact(s) skipped (already on target broker).`
      : "";

  return success({
    message: `Reassigned ${result.reassignedCount} contact(s) to a new team lead.${skipMessage}${overrideMessage}`,
    reassignedCount: result.reassignedCount,
    skippedCount: result.skippedCount,
  });
}
