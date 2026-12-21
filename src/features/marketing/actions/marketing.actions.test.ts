import { beforeEach, expect, it, vi } from "vitest";
import {
  auditLogs,
  automationEnrollments,
  automationRuns,
  campaignRecipients,
  campaigns,
  emailTemplates,
  tasks,
} from "@/db/schema";

const fixture = vi.hoisted(() => ({
  permissions: new Set<string>(),
  reads: [] as unknown[][],
  writes: [] as { kind: string; table: unknown; values?: unknown }[],
  // Update and delete `.returning()` find no row, as when another request got there first.
  gone: false,
  /** Inserts throw: a duplicate name, or any other database error. */
  failInsert: false as false | "duplicate" | "outage",
  emailProvider: undefined as { send: () => Promise<void> } | undefined,
  delivery: { success: true, data: { status: "completed", processed: 2 } } as unknown,
}));
vi.mock("@/lib/permissions/authorization", () => ({
  requirePermission: async (permission: string) => {
    if (!fixture.permissions.has(permission)) throw new Error("Forbidden");
    return {
      userId: "00000000-0000-4000-8000-0000000000aa",
      organizationId: "org",
      permissions: fixture.permissions,
    };
  },
}));
vi.mock("@/lib/permissions/scope", () => ({
  contactScopeCondition: () => undefined,
  dealScopeCondition: () => undefined,
}));
vi.mock("@/lib/permissions/active-assignees", () => ({
  lockActiveAssignees: async () => undefined,
}));
vi.mock("@/lib/messaging/providers", () => ({
  getEmailProvider: () => fixture.emailProvider,
  getSmsProvider: () => undefined,
}));
vi.mock("../lib/campaign-delivery", () => ({
  deliverCampaign: async () => fixture.delivery,
  escapeHtml: (value: string) => value,
  render: (value: string) => value,
}));
vi.mock("@/lib/logger", () => ({ logError: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/db", () => {
  const read = () => {
    const rows = fixture.reads.shift() ?? [];
    const chain = Object.assign(Promise.resolve(rows), {} as Record<string, unknown>);
    for (const key of ["from", "innerJoin", "leftJoin", "where", "for", "limit", "orderBy"])
      chain[key] = () => chain;
    return chain;
  };
  const returned = () =>
    Object.assign(Promise.resolve(), {
      returning: async () => (fixture.gone ? [] : [{ id: "row" }]),
    });
  const db = {
    select: read,
    execute: async () => undefined,
    update: (table: unknown) => ({
      set: (values: unknown) => ({
        where: () => {
          fixture.writes.push({ kind: "update", table, values });
          return returned();
        },
      }),
    }),
    delete: (table: unknown) => ({
      where: () => {
        fixture.writes.push({ kind: "delete", table });
        return returned();
      },
    }),
    insert: (table: unknown) => ({
      values: (values: unknown) => {
        if (fixture.failInsert === "duplicate")
          throw Object.assign(new Error("duplicate key value"), { code: "23505" });
        if (fixture.failInsert) throw new Error("connection refused");
        fixture.writes.push({ kind: "insert", table, values });
        const list = Array.isArray(values) ? values : [values];
        return Object.assign(Promise.resolve(), {
          returning: async () => list.map((_, i) => ({ id: `new-${i}` })),
        });
      },
    }),
    transaction: async (work: (t: unknown) => unknown) => work(db),
  };
  return { db };
});

const {
  saveEmailTemplate,
  toggleMessageTemplate,
  createCampaign,
  sendCampaign,
  pauseCampaign,
  addAutomationStep,
  executeNextStep,
} = await import("./marketing.actions");
const { archiveMarketingRecord, restoreMarketingRecord } =
  await import("./marketing-archive.actions");
const campaignId = "00000000-0000-4000-8000-0000000000c1";
const templateId = "00000000-0000-4000-8000-000000000001";
const contactA = "00000000-0000-4000-8000-000000000002";
const contactB = "00000000-0000-4000-8000-000000000003";
const sequenceId = "00000000-0000-4000-8000-000000000004";
const agent = "00000000-0000-4000-8000-0000000000cc";
const campaign = {
  name: "December launch",
  channel: "email",
  emailTemplateId: templateId,
  smsTemplateId: "",
  scheduledAt: "",
  contactIds: [contactA, contactB],
};
const written = (table: unknown) => fixture.writes.filter((write) => write.table === table);
const audited = () => written(auditLogs).map((write) => write.values);

beforeEach(() => {
  fixture.permissions = new Set(["marketing.manage", "marketing.send", "marketing.delete"]);
  fixture.reads = [];
  fixture.writes = [];
  fixture.gone = false;
  fixture.failInsert = false;
  fixture.emailProvider = undefined;
  fixture.delivery = { success: true, data: { status: "completed", processed: 2 } };
});

it("refuses to archive a campaign without Archive marketing, and reads nothing", async () => {
  fixture.permissions.delete("marketing.delete");
  fixture.reads = [[{ id: "c", status: "draft" }]];
  await expect(archiveMarketingRecord("campaign", campaignId)).rejects.toThrow("Forbidden");
  expect(fixture.reads).toHaveLength(1);
  expect(fixture.writes).toEqual([]);
});

it("refuses an email campaign with no template, and writes nothing", async () => {
  const result = await createCampaign({ ...campaign, emailTemplateId: "" });
  expect(result).toMatchObject({
    success: false,
    error: { message: "Select an email template." },
  });
  expect(fixture.writes).toEqual([]);
});

it("refuses an email template from another organization", async () => {
  fixture.reads = [[]];
  const result = await createCampaign(campaign);
  expect(result).toMatchObject({
    success: false,
    error: { message: "Select an email template from your organization." },
  });
  expect(fixture.writes).toEqual([]);
});

it("refuses a campaign when a recipient is out of scope or has not consented", async () => {
  fixture.reads = [[{ id: templateId }], [{ id: contactA }]];
  const result = await createCampaign(campaign);
  expect(result).toMatchObject({
    success: false,
    error: { message: "One or more recipients are unavailable or have not consented." },
  });
  expect(fixture.writes).toEqual([]);
});

it("counts a recipient picked twice once, and schedules a campaign that has a time", async () => {
  fixture.reads = [[{ id: templateId }], [{ id: contactA }, { id: contactB }]];
  const result = await createCampaign({
    ...campaign,
    contactIds: [contactA, contactA, contactB],
    scheduledAt: "2026-12-20T09:00",
  });
  expect(result).toEqual({ success: true, data: { id: "new-0" } });
  expect(written(campaigns)[0].values).toMatchObject({ status: "scheduled" });
  expect(written(campaignRecipients)[0].values).toEqual([
    { campaignId: "new-0", contactId: contactA },
    { campaignId: "new-0", contactId: contactB },
  ]);
  expect(audited()).toEqual([
    expect.objectContaining({
      action: "create",
      entityType: "campaign",
      newValues: expect.objectContaining({ recipientCount: 2 }),
    }),
  ]);
});

it("saves a campaign with no time as a draft", async () => {
  fixture.reads = [[{ id: templateId }], [{ id: contactA }, { id: contactB }]];
  await createCampaign(campaign);
  expect(written(campaigns)[0].values).toMatchObject({ status: "draft", scheduledAt: null });
});

it("answers a database failure on create campaign with a plain message", async () => {
  fixture.reads = [[{ id: templateId }], [{ id: contactA }, { id: contactB }]];
  fixture.failInsert = "outage";
  expect(await createCampaign(campaign)).toMatchObject({
    success: false,
    error: { message: "Couldn't create the campaign." },
  });
});

it("passes on a failed delivery and records nothing", async () => {
  fixture.delivery = { success: false, error: { code: "CONFLICT", message: "Already sent." } };
  expect(await sendCampaign("c")).toEqual(fixture.delivery);
  expect(fixture.writes).toEqual([]);
});

it("records what was sent after a delivery", async () => {
  expect(await sendCampaign("c")).toEqual({ success: true, data: { id: "c" } });
  expect(audited()).toEqual([
    expect.objectContaining({ newValues: { status: "completed", processed: 2 } }),
  ]);
});

it.each([
  ["paused", "That campaign is already paused."],
  ["completed", "A completed campaign cannot be paused."],
])("refuses to pause a %s campaign", async (status, message) => {
  fixture.reads = [[{ id: "c", status }]];
  expect(await pauseCampaign("c")).toMatchObject({ success: false, error: { message } });
  expect(fixture.writes).toEqual([]);
});

it("pauses a running campaign and records the status it had", async () => {
  fixture.reads = [[{ id: "c", status: "running" }]];
  expect(await pauseCampaign("c")).toEqual({ success: true, data: { id: "c" } });
  expect(written(campaigns)).toEqual([
    expect.objectContaining({
      kind: "update",
      values: expect.objectContaining({ status: "paused" }),
    }),
  ]);
  expect(audited()).toEqual([
    expect.objectContaining({ oldValues: { status: "running" }, newValues: { status: "paused" } }),
  ]);
});

it.each(["running", "completed"])("refuses to archive a %s campaign", async (status) => {
  fixture.reads = [[{ name: "Launch" }], [{ status }]];
  expect(await archiveMarketingRecord("campaign", campaignId)).toMatchObject({
    success: false,
    error: { message: "Campaigns that started sending can't be archived." },
  });
  expect(fixture.writes).toEqual([]);
});

it("archives a draft campaign and logs it", async () => {
  fixture.reads = [[{ name: "Launch" }], [{ status: "draft" }]];
  expect(await archiveMarketingRecord("campaign", campaignId)).toEqual({
    success: true,
    data: { id: campaignId },
  });
  expect(written(campaigns)).toEqual([
    expect.objectContaining({
      kind: "update",
      values: expect.objectContaining({ archivedAt: expect.any(Date) }),
    }),
  ]);
  expect(audited()).toEqual([
    expect.objectContaining({ action: "archive", entityType: "campaign", entityId: campaignId }),
  ]);
});

it("restores a campaign as a draft so a past schedule doesn't send it", async () => {
  fixture.reads = [[{ name: "Launch" }]];
  expect((await restoreMarketingRecord("campaign", campaignId)).success).toBe(true);
  expect(written(campaigns)).toEqual([
    expect.objectContaining({
      values: expect.objectContaining({ archivedAt: null, status: "draft", scheduledAt: null }),
    }),
  ]);
  expect(audited()).toEqual([expect.objectContaining({ action: "restore" })]);
});

it("refuses to restore a template while a live one has its name", async () => {
  fixture.reads = [[{ name: "Welcome" }], [{ id: "other" }]];
  expect(await restoreMarketingRecord("email", templateId)).toMatchObject({
    success: false,
    error: { message: "Another template is named Welcome." },
  });
  expect(fixture.writes).toEqual([]);
});

it("refuses to archive a follow-up that has people in it", async () => {
  fixture.reads = [[{ name: "Nurture" }], [{ count: 1 }]];
  expect(await archiveMarketingRecord("sequence", sequenceId)).toMatchObject({
    success: false,
    error: { message: "A follow-up with people in it can't be archived." },
  });
  expect(fixture.writes).toEqual([]);
});

it.each([
  ["an unfinished campaign", [[{ count: 1 }]], "Template is used by an unfinished campaign."],
  [
    "an active follow-up",
    [[{ count: 0 }], [{ count: 2 }]],
    "This template is used by a follow-up.",
  ],
])("refuses to archive a template used by %s", async (_, counts, message) => {
  fixture.reads = [[{ name: "Welcome" }], ...counts];
  expect(await archiveMarketingRecord("email", templateId)).toMatchObject({
    success: false,
    error: { message },
  });
  expect(fixture.writes).toEqual([]);
});

it("records nothing when the template to turn off is not found", async () => {
  fixture.gone = true;
  expect(await toggleMessageTemplate("email", templateId, false)).toMatchObject({
    success: false,
    error: { message: "Template not found." },
  });
  expect(audited()).toEqual([]);
});

it("reports a duplicate name when the template's name is taken", async () => {
  fixture.failInsert = "duplicate";
  const result = await saveEmailTemplate({ name: "Welcome", subject: "Hi", bodyHtml: "<p>Hi</p>" });
  expect(result).toMatchObject({
    success: false,
    error: { message: "An email template with this name already exists." },
  });
  expect(written(emailTemplates)).toEqual([]);
});

it("reports any other database error as a failed save, not a duplicate name", async () => {
  fixture.failInsert = "outage";
  const result = await saveEmailTemplate({ name: "Welcome", subject: "Hi", bodyHtml: "<p>Hi</p>" });
  expect(result).toMatchObject({
    success: false,
    error: { message: "Couldn't save the template." },
  });
});

it("adds a step after the follow-up's last one", async () => {
  // The follow-up, then (locked) the follow-up again, then the next step number.
  fixture.reads = [[{ id: sequenceId }], [{ id: sequenceId }], [{ next: 3 }]];
  const result = await addAutomationStep({
    sequenceId,
    actionType: "wait",
    delayMinutes: 60,
    emailTemplateId: "",
    smsTemplateId: "",
  });
  expect(result.success).toBe(true);
  expect(fixture.writes).toContainEqual(
    expect.objectContaining({ kind: "insert", values: expect.objectContaining({ stepOrder: 3 }) }),
  );
});

it("refuses a step whose settings are not valid JSON, and writes nothing", async () => {
  fixture.reads = [[{ id: sequenceId }]];
  const result = await addAutomationStep({
    sequenceId,
    actionType: "wait",
    delayMinutes: 60,
    emailTemplateId: "",
    smsTemplateId: "",
    configuration: "{not json",
  });
  expect(result).toMatchObject({
    success: false,
    error: { message: "Configuration must be valid JSON." },
  });
  expect(fixture.writes).toEqual([]);
});

const enrollment = (overrides: Record<string, unknown> = {}) => ({
  id: "enrollment",
  sequenceId,
  contactId: contactA,
  dealId: null,
  current: 0,
  enrolledAt: new Date("2026-12-01T00:00:00Z"),
  ...overrides,
});
const step = (overrides: Record<string, unknown> = {}) => ({
  id: "step",
  stepOrder: 1,
  actionType: "send_email",
  delayMinutes: 0,
  emailTemplateId: templateId,
  smsTemplateId: null,
  taskTitle: null,
  configuration: {},
  ...overrides,
});

it("refuses to run a step before its wait is over, and writes nothing", async () => {
  fixture.reads = [
    [enrollment({ enrolledAt: new Date() })],
    [step({ delayMinutes: 60 })],
    [],
    [{ at: null }],
  ];
  const result = await executeNextStep("enrollment");
  expect(result.success).toBe(false);
  expect(result).toMatchObject({ error: { message: expect.stringContaining("Manila time") } });
  expect(fixture.writes).toEqual([]);
});

it("completes the enrollment when no steps are left", async () => {
  fixture.reads = [[enrollment()], [], [], [{ at: null }]];
  expect(await executeNextStep("enrollment")).toEqual({
    success: true,
    data: { id: "enrollment" },
  });
  expect(written(automationEnrollments)).toEqual([
    expect.objectContaining({ values: expect.objectContaining({ status: "completed" }) }),
  ]);
  expect(audited()).toEqual([
    expect.objectContaining({ newValues: expect.objectContaining({ reason: "no_more_steps" }) }),
  ]);
});

it("refuses a step another click already claimed, and starts no run", async () => {
  fixture.reads = [[enrollment()], [step()], [], [{ at: null }]];
  fixture.gone = true;
  expect(await executeNextStep("enrollment")).toMatchObject({
    success: false,
    error: { message: "This step is already running." },
  });
  expect(written(automationRuns)).toEqual([]);
});

it("fails the run and the enrollment when email is not set up, with a plain message", async () => {
  fixture.reads = [[enrollment()], [step()], [], [{ at: null }]];
  expect(await executeNextStep("enrollment")).toMatchObject({
    success: false,
    error: { message: "Email isn't set up yet. Ask an Administrator." },
  });
  expect(written(automationRuns).map((write) => write.values)).toEqual([
    expect.objectContaining({ status: "running" }),
    expect.objectContaining({ status: "failed" }),
  ]);
  expect(written(automationEnrollments).at(-1)?.values).toEqual({ status: "failed" });
  expect(audited()).toEqual([
    expect.objectContaining({ newValues: expect.objectContaining({ status: "failed" }) }),
  ]);
});

it("gives a follow-up task to the contact's agent, not whoever ran the step", async () => {
  fixture.reads = [
    [enrollment()],
    [step({ actionType: "create_task", taskTitle: "Call back" })],
    [],
    [{ at: null }],
    [{ userId: agent }],
  ];
  expect((await executeNextStep("enrollment")).success).toBe(true);
  expect(written(tasks)[0].values).toMatchObject({ title: "Call back", assignedUserId: agent });
});

it("creates no task for an archived contact, and says why", async () => {
  fixture.reads = [[enrollment()], [step({ actionType: "create_task" })], [], [{ at: null }], []];
  expect(await executeNextStep("enrollment")).toMatchObject({
    success: false,
    error: { message: "The contact is archived, so the follow-up stopped." },
  });
  expect(written(tasks)).toEqual([]);
  expect(audited()).toEqual([
    expect.objectContaining({
      newValues: expect.objectContaining({
        errorMessage: "The contact is archived, so the follow-up stopped.",
      }),
    }),
  ]);
});
