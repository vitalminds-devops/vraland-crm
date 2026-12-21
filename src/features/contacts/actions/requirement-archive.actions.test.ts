import { beforeEach, expect, it, vi } from "vitest";
import { archiveContactRequirement, restoreContactRequirement } from "./requirement.actions";

const id = "10000000-0000-4000-8000-000000000001";
const mock = vi.hoisted(() => ({
  reads: [] as unknown[][],
  updates: [] as Record<string, unknown>[],
  audits: [] as Record<string, unknown>[],
}));
vi.mock("@/db", () => {
  const read = () => {
    const rows = mock.reads.shift() ?? [];
    const chain = Object.assign(Promise.resolve(rows), {} as Record<string, unknown>);
    for (const key of ["from", "where", "limit"]) chain[key] = () => chain;
    return chain;
  };
  const db = {
    select: read,
    update: () => ({
      set: (values: Record<string, unknown>) => ({
        where: async () => void mock.updates.push(values),
      }),
    }),
    insert: () => ({
      values: async (values: Record<string, unknown>) => void mock.audits.push(values),
    }),
    transaction: async (work: (tx: unknown) => unknown) => work(db),
  };
  return { db };
});
vi.mock("@/lib/permissions/authorization", () => ({
  requirePermission: async () => ({ organizationId: "org", userId: "user" }),
  canAccessResource: async () => true,
}));
vi.mock("@/lib/logger", () => ({ logError: vi.fn() }));
vi.mock("@/lib/storage/document-storage", () => ({ getDocumentStorage: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

const row = { id, contactId: "contact", documentType: "valid_id", label: "Valid ID", status: "x" };

beforeEach(() => {
  mock.reads = [];
  mock.updates = [];
  mock.audits = [];
});

it("archives a requirement and logs it", async () => {
  mock.reads = [[row]];
  expect((await archiveContactRequirement({ id })).success).toBe(true);
  expect(mock.updates).toEqual([expect.objectContaining({ archivedAt: expect.any(Date) })]);
  expect(mock.audits).toEqual([expect.objectContaining({ action: "archive", entityId: id })]);
});

it("restores a requirement", async () => {
  mock.reads = [[row], []];
  expect((await restoreContactRequirement({ id })).success).toBe(true);
  expect(mock.updates).toEqual([expect.objectContaining({ archivedAt: null })]);
  expect(mock.audits).toEqual([expect.objectContaining({ action: "restore" })]);
});

it("refuses to restore while a live one of the same type is listed", async () => {
  mock.reads = [[row], [{ id: "live" }]];
  expect(await restoreContactRequirement({ id })).toMatchObject({
    success: false,
    error: { message: "Valid ID is already on the checklist." },
  });
  expect(mock.updates).toEqual([]);
});
