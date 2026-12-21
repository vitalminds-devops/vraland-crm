import { beforeEach, expect, it, vi } from "vitest";
import { calendarEvents, calendarEventUsers, propertyViewings } from "@/db/schema";

const fixture = vi.hoisted(() => ({
  permissions: new Set<string>(),
  reads: [] as unknown[][],
  writes: [] as { kind: string; table: unknown; values?: unknown }[],
  active: [] as string[],
}));
vi.mock("@/lib/permissions/authorization", () => ({
  requirePermission: async () => ({
    userId: "00000000-0000-4000-8000-0000000000aa",
    organizationId: "org",
    permissions: fixture.permissions,
  }),
  canAccessResource: async () => true,
}));
vi.mock("@/lib/permissions/viewings", () => ({ canEditViewing: () => true }));
vi.mock("@/lib/permissions/active-assignees", () => ({
  InactiveAssigneeError: class extends Error {},
  lockActiveAssignees: async () => undefined,
}));
vi.mock("../queries/invitees.queries", () => ({ activeUserIds: async () => fixture.active }));
vi.mock("@/features/marketing/lib/auto-enroll", () => ({ enrollByTrigger: vi.fn() }));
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
  const db = {
    select: read,
    execute: async () => undefined,
    update: (table: unknown) => ({
      set: (values: unknown) => ({
        where: async () => void fixture.writes.push({ kind: "update", table, values }),
      }),
    }),
    delete: (table: unknown) => ({
      where: async () => void fixture.writes.push({ kind: "delete", table }),
    }),
    insert: (table: unknown) => ({
      values: (values: unknown) => {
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

const { createCalendarEvent, createViewing, updateCalendarEvent, archiveCalendarEvent } =
  await import("./calendar.actions");
const me = "00000000-0000-4000-8000-0000000000aa";
const other = "00000000-0000-4000-8000-0000000000bb";
const eventId = "00000000-0000-4000-8000-000000000001";
const event = {
  title: "Site visit",
  eventType: "meeting",
  startAt: "2026-12-15T09:00",
  endAt: "2026-12-15T10:00",
  contactId: null,
  propertyId: null,
  dealId: null,
};
const written = (table: unknown) => fixture.writes.filter((write) => write.table === table);

beforeEach(() => {
  fixture.permissions = new Set(["calendar.manage"]);
  fixture.reads = [];
  fixture.writes = [];
  fixture.active = [];
});

it("refuses to invite others without Invite others to events, and writes nothing", async () => {
  const result = await createCalendarEvent({ ...event, inviteeUserIds: [other] });
  expect(result).toMatchObject({
    success: false,
    error: { message: "You can only add events to your own calendar." },
  });
  expect(fixture.writes).toEqual([]);
});

it("refuses to invite everyone without Invite everyone to events", async () => {
  fixture.permissions.add("calendar.assign");
  const result = await createCalendarEvent({ ...event, inviteEveryone: true });
  expect(result).toMatchObject({
    success: false,
    error: { message: "You can't invite everyone to events." },
  });
  expect(fixture.writes).toEqual([]);
});

it("refuses an invitee who is no longer active", async () => {
  fixture.permissions.add("calendar.assign");
  fixture.active = [me];
  const result = await createCalendarEvent({ ...event, inviteeUserIds: [me, other] });
  expect(result).toMatchObject({
    success: false,
    error: { message: "Someone you invited is no longer active." },
  });
  expect(fixture.writes).toEqual([]);
});

it("saves a repeating event once per occurrence; the creator accepts, others answer later", async () => {
  fixture.permissions.add("calendar.assign");
  fixture.active = [me, other];
  const result = await createCalendarEvent({
    ...event,
    inviteeUserIds: [me, other],
    repeat: "weekly",
    repeatCount: 3,
  });
  expect(result).toEqual({ success: true, data: { id: "new-0" } });
  expect(written(calendarEvents)[0].values).toHaveLength(3);
  const invites = written(calendarEventUsers)[0].values as {
    userId: string;
    attendeeStatus: string;
  }[];
  expect(invites).toHaveLength(6);
  expect(invites.filter((row) => row.userId === me).map((row) => row.attendeeStatus)).toEqual([
    "accepted",
    "accepted",
    "accepted",
  ]);
  expect(
    invites
      .filter((row) => row.userId === other)
      .every((row) => row.attendeeStatus === "needs_action"),
  ).toBe(true);
});

it("refuses a viewing that overlaps the agent's other viewing, and writes nothing", async () => {
  fixture.reads = [[{ id: "clash" }]];
  const result = await createViewing({
    propertyId: "00000000-0000-4000-8000-000000000002",
    contactId: "00000000-0000-4000-8000-000000000003",
    agentUserId: null,
    title: "Viewing",
    startAt: "2026-12-15T09:00",
    endAt: "2026-12-15T10:00",
  });
  expect(result).toMatchObject({
    success: false,
    error: { message: "They already have a viewing at that time." },
  });
  expect(fixture.writes).toEqual([]);
});

const saved = (overrides: Record<string, unknown> = {}) => ({
  id: eventId,
  title: "Site visit",
  startAt: new Date("2026-12-15T01:00:00Z"),
  endAt: new Date("2026-12-15T02:00:00Z"),
  createdBy: me,
  contactId: null,
  propertyId: null,
  dealId: null,
  organizationId: "org",
  viewingId: null,
  viewingAgentId: null,
  viewingContactId: null,
  viewingPropertyId: null,
  viewingStatus: null,
  ...overrides,
});

it("asks everyone invited to answer again when an event moves", async () => {
  fixture.reads = [[saved()]];
  const result = await updateCalendarEvent({
    ...event,
    id: eventId,
    startAt: "2026-12-16T09:00",
    endAt: "2026-12-16T10:00",
  });
  expect(result).toEqual({ success: true, data: { id: eventId } });
  expect(written(calendarEventUsers)).toEqual([
    expect.objectContaining({
      kind: "update",
      values: { attendeeStatus: "needs_action", responseNote: null, respondedAt: null },
    }),
  ]);
});

it("keeps everyone's answers when an event changes but keeps its time", async () => {
  fixture.reads = [[saved()]];
  await updateCalendarEvent({ ...event, id: eventId, title: "Site visit, gate B" });
  expect(written(calendarEventUsers)).toEqual([]);
});

it("puts a rescheduled viewing back on the schedule once it has a new time", async () => {
  fixture.reads = [
    [saved({ viewingId: "viewing", viewingAgentId: me, viewingStatus: "rescheduled" })],
    [],
  ];
  const result = await updateCalendarEvent({
    ...event,
    id: eventId,
    startAt: "2026-12-16T09:00",
    endAt: "2026-12-16T10:00",
  });
  expect(result.success).toBe(true);
  expect(written(propertyViewings)).toEqual([
    expect.objectContaining({
      kind: "update",
      values: expect.objectContaining({ status: "scheduled" }),
    }),
  ]);
});

it("refuses to change someone else's event without Change others' events", async () => {
  fixture.reads = [[saved({ createdBy: other })]];
  const result = await archiveCalendarEvent(eventId);
  expect(result).toMatchObject({
    success: false,
    error: { message: "You can only change your own events and viewings." },
  });
  expect(fixture.writes).toEqual([]);
});

it.each(["completed", "no_show"])("refuses to archive a %s viewing", async (viewingStatus) => {
  fixture.reads = [[saved({ viewingId: "viewing", viewingAgentId: me, viewingStatus })], []];
  const result = await archiveCalendarEvent(eventId);
  expect(result).toMatchObject({
    success: false,
    error: { message: "This viewing has an outcome on record and can't be archived." },
  });
  expect(fixture.writes).toEqual([]);
});

it("archives a scheduled viewing and records what it was", async () => {
  fixture.reads = [
    [saved({ viewingId: "viewing", viewingAgentId: me, viewingStatus: "scheduled" })],
    [],
  ];
  expect(await archiveCalendarEvent(eventId)).toEqual({ success: true, data: { id: eventId } });
  expect(written(calendarEvents)).toEqual([
    {
      kind: "update",
      table: calendarEvents,
      values: expect.objectContaining({ archivedAt: expect.any(Date) }),
    },
  ]);
});
