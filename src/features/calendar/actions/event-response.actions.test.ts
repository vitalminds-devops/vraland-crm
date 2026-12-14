import { beforeEach, expect, it, vi } from "vitest";
import { activities, calendarEventUsers } from "@/db/schema";

const fixture = vi.hoisted(() => ({
  reads: [] as unknown[][],
  writes: [] as { kind: string; table: unknown; values?: unknown }[],
}));
vi.mock("@/lib/permissions/authorization", () => ({
  requirePermission: async () => ({ userId: "user", organizationId: "org" }),
}));
vi.mock("@/lib/logger", () => ({ logError: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/db", () => {
  const read = () => {
    const rows = fixture.reads.shift() ?? [];
    const chain = Object.assign(Promise.resolve(rows), {} as Record<string, unknown>);
    for (const key of ["from", "innerJoin", "where", "for", "limit"]) chain[key] = () => chain;
    return chain;
  };
  const tx = {
    select: read,
    update: (table: unknown) => ({
      set: (values: unknown) => ({
        where: async () => void fixture.writes.push({ kind: "update", table, values }),
      }),
    }),
    insert: (table: unknown) => ({
      values: async (values: unknown) =>
        void fixture.writes.push({ kind: "insert", table, values }),
    }),
  };
  return { db: { transaction: async (work: (t: typeof tx) => unknown) => work(tx) } };
});

const { respondToCalendarEvent } = await import("./event-response.actions");
const eventId = "00000000-0000-4000-8000-000000000001";
const invite = {
  title: "Site visit",
  contactId: null,
  propertyId: null,
  dealId: null,
  status: "needs_action",
  note: null,
};
const write = (table: unknown) => fixture.writes.find((entry) => entry.table === table)?.values;

beforeEach(() => {
  fixture.reads = [];
  fixture.writes = [];
});

it("refuses an answer from someone not invited, and writes nothing", async () => {
  const result = await respondToCalendarEvent({ eventId, response: "accepted" });
  expect(result).toMatchObject({ success: false });
  expect(fixture.writes).toEqual([]);
});

it("keeps the reason when declining", async () => {
  fixture.reads = [[invite]];
  const result = await respondToCalendarEvent({ eventId, response: "declined", note: "Out sick" });
  expect(result).toEqual({ success: true, data: { id: eventId } });
  expect(write(calendarEventUsers)).toMatchObject({
    attendeeStatus: "declined",
    responseNote: "Out sick",
  });
  expect(write(activities)).toMatchObject({ summary: "Site visit was declined: Out sick" });
});

it("drops an earlier reason when accepting", async () => {
  fixture.reads = [[{ ...invite, status: "declined", note: "Out sick" }]];
  await respondToCalendarEvent({ eventId, response: "accepted", note: "ignored" });
  expect(write(calendarEventUsers)).toMatchObject({
    attendeeStatus: "accepted",
    responseNote: null,
  });
  expect(write(activities)).toMatchObject({ summary: "Site visit was accepted." });
});
