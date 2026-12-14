import { beforeEach, expect, it, vi } from "vitest";
import { activities, auditLogs, developments } from "@/db/schema";

const fixture = vi.hoisted(() => ({
  permissions: new Set<string>(),
  reads: [] as unknown[][],
  writes: [] as { kind: string; table: unknown; values?: unknown }[],
  failWrite: false,
}));
vi.mock("@/lib/permissions/authorization", () => ({
  requirePermission: async (permission: string) => {
    if (!fixture.permissions.has(permission)) throw new Error("Forbidden");
    return { userId: "user", organizationId: "org", permissions: fixture.permissions };
  },
}));
vi.mock("@/lib/record-codes", () => ({ nextRecordCode: async () => "DEV-0001" }));
vi.mock("@/lib/logger", () => ({ logError: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/db", () => {
  const read = () => {
    const rows = fixture.reads.shift() ?? [];
    const chain = Object.assign(Promise.resolve(rows), {} as Record<string, unknown>);
    for (const key of ["from", "where", "for", "limit"]) chain[key] = () => chain;
    return chain;
  };
  const db = {
    select: read,
    update: (table: unknown) => ({
      set: (values: unknown) => ({
        where: async () => void fixture.writes.push({ kind: "update", table, values }),
      }),
    }),
    insert: (table: unknown) => ({
      values: (values: unknown) => {
        fixture.writes.push({ kind: "insert", table, values });
        return Object.assign(Promise.resolve(), { returning: async () => [{ id: "new-0" }] });
      },
    }),
    transaction: async (work: (t: unknown) => unknown) => {
      if (fixture.failWrite) throw new Error("connection lost");
      return work(db);
    },
  };
  return { db };
});

const { createDevelopment, updateDevelopment } = await import("./development.actions");
const id = "00000000-0000-4000-8000-000000000001";
const input = {
  name: "Vista Hills",
  description: null,
  status: "active" as const,
  addressLine1: null,
  barangay: null,
  city: "Cebu",
  province: null,
  postalCode: null,
  launchDate: null,
  completionDate: null,
};
const written = (table: unknown) => fixture.writes.filter((write) => write.table === table);
const plainFailure = {
  success: false,
  error: { message: "Couldn't save the development. Try again." },
};

beforeEach(() => {
  fixture.permissions = new Set(["developments.create", "developments.update"]);
  fixture.reads = [];
  fixture.writes = [];
  fixture.failWrite = false;
});

it("refuses to add a development without Add developments, and writes nothing", async () => {
  fixture.permissions.delete("developments.create");
  await expect(createDevelopment(input)).rejects.toThrow("Forbidden");
  expect(fixture.writes).toEqual([]);
});

it("refuses a development without a name, and writes nothing", async () => {
  const result = await createDevelopment({ ...input, name: " " });
  expect(result).toMatchObject({ success: false, error: { code: "VALIDATION_ERROR" } });
  expect(fixture.writes).toEqual([]);
});

it("adds a development with a code in the user's organization and records it", async () => {
  expect(await createDevelopment(input)).toEqual({ success: true, data: { id: "new-0" } });
  expect(written(developments)[0].values).toMatchObject({
    name: "Vista Hills",
    organizationId: "org",
    code: "DEV-0001",
  });
  expect(written(activities)[0].values).toMatchObject({
    activityType: "development.created",
    metadata: { developmentId: "new-0" },
  });
  expect(written(auditLogs)[0].values).toMatchObject({
    action: "create",
    entityType: "development",
    entityId: "new-0",
    newValues: { name: "Vista Hills", status: "active" },
  });
});

it("returns the plain failure message when adding hits a database error", async () => {
  fixture.failWrite = true;
  expect(await createDevelopment(input)).toMatchObject(plainFailure);
});

it("refuses to change a development without Change developments, and writes nothing", async () => {
  fixture.permissions.delete("developments.update");
  await expect(updateDevelopment(id, input)).rejects.toThrow("Forbidden");
  expect(fixture.writes).toEqual([]);
});

it("refuses to change a development outside the user's organization, and writes nothing", async () => {
  fixture.reads = [[]];
  // Not found, not a database error.
  expect(await updateDevelopment(id, input)).toMatchObject({
    success: false,
    error: { code: "NOT_FOUND", message: "Couldn't find that development." },
  });
  expect(fixture.writes).toEqual([]);
});

it("changes a development and records only the fields that changed", async () => {
  fixture.reads = [
    [
      {
        name: "Vista Hills",
        status: "planning",
        city: "Cebu",
        launchDate: null,
        completionDate: null,
      },
    ],
  ];
  expect(await updateDevelopment(id, input)).toEqual({ success: true, data: { id } });
  expect(written(developments)).toEqual([
    expect.objectContaining({
      kind: "update",
      values: expect.objectContaining({ status: "active" }),
    }),
  ]);
  expect(written(auditLogs)[0].values).toMatchObject({
    action: "update",
    entityId: id,
    oldValues: { status: "planning" },
    newValues: { status: "active" },
  });
});

it("records nothing when a save changes nothing", async () => {
  fixture.reads = [[{ ...input }]];
  expect(await updateDevelopment(id, input)).toEqual({ success: true, data: { id } });
  expect(written(activities)).toEqual([]);
  expect(written(auditLogs)).toEqual([]);
});

it("records a change to the description too", async () => {
  fixture.reads = [[{ ...input, description: "Old text" }]];
  await updateDevelopment(id, input);
  expect(written(auditLogs)[0].values).toMatchObject({
    oldValues: { description: "Old text" },
    newValues: { description: null },
  });
});

it("returns the plain failure message when changing hits a database error", async () => {
  fixture.failWrite = true;
  expect(await updateDevelopment(id, input)).toMatchObject(plainFailure);
});
