import { beforeEach, expect, it, vi } from "vitest";
import { auditLogs, developments, properties } from "@/db/schema";
import { requirePermission } from "@/lib/permissions/authorization";
import { archiveDevelopment, restoreDevelopment } from "./development-archive.actions";

const id = "10000000-0000-4000-8000-000000000001";
const mock = vi.hoisted(() => ({
  development: null as { name: string; code: string } | null,
  taken: false,
  used: new Set<unknown>(),
  locks: [] as unknown[],
  deleted: [] as unknown[],
  inserts: [] as { table: unknown; values: Record<string, unknown> }[],
  removed: [] as string[],
  revalidated: [] as string[],
}));

vi.mock("@/db", () => ({
  db: {
    transaction: async (work: (tx: unknown) => unknown) =>
      work({
        select: () => ({
          from: (table: unknown) => ({
            where: () => ({
              for: async () => {
                mock.locks.push(table);
                return mock.development ? [mock.development] : [];
              },
              limit: async () =>
                mock.used.has(table) || (table === developments && mock.taken)
                  ? [{ id: "row" }]
                  : [],
            }),
          }),
        }),
        update: (table: unknown) => ({
          set: (values: { archivedAt: Date | null }) => ({
            where: async () => mock.deleted.push({ table, archivedAt: values.archivedAt }),
          }),
        }),
        insert: (table: unknown) => ({
          values: async (values: Record<string, unknown>) => mock.inserts.push({ table, values }),
        }),
      }),
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: (path: string) => mock.revalidated.push(path) }));
vi.mock("@/lib/logger", () => ({ logError: vi.fn() }));
vi.mock("@/lib/permissions/authorization", () => ({
  requirePermission: vi.fn(async () => ({ organizationId: "organization", userId: "admin" })),
}));

beforeEach(() => {
  mock.development = { name: "Vista", code: "VST" };
  mock.taken = false;
  mock.used = new Set();
  mock.locks = [];
  mock.deleted = [];
  mock.inserts = [];
  mock.removed = [];
  mock.revalidated = [];
});

it("archives an empty development, keeps its cover and records who did it", async () => {
  expect(await archiveDevelopment(id)).toEqual({ success: true, data: undefined });
  expect(requirePermission).toHaveBeenCalledWith("developments.delete");
  expect(mock.locks).toEqual([developments]);
  expect(mock.deleted).toEqual([{ table: developments, archivedAt: expect.any(Date) }]);
  expect(mock.inserts.find((write) => write.table === auditLogs)?.values).toMatchObject({
    action: "archive",
    entityType: "development",
    entityId: id,
    oldValues: { name: "Vista", code: "VST" },
  });
  expect(mock.removed).toEqual([]);
  expect(mock.revalidated).toEqual(["/developments", "/developments/archive"]);
});

it("restores an archived development", async () => {
  expect(await restoreDevelopment(id)).toEqual({ success: true, data: undefined });
  expect(mock.deleted).toEqual([{ table: developments, archivedAt: null }]);
  expect(mock.inserts.find((write) => write.table === auditLogs)?.values).toMatchObject({
    action: "restore",
  });
});

it("refuses to restore while a live development uses its code", async () => {
  mock.taken = true;
  expect(await restoreDevelopment(id)).toMatchObject({
    success: false,
    error: { message: "Another development uses the code VST." },
  });
  expect(mock.deleted).toEqual([]);
});

it("refuses while properties still belong to it", async () => {
  mock.used.add(properties);
  expect(await archiveDevelopment(id)).toMatchObject({
    success: false,
    error: { message: expect.stringContaining("Remove its properties first") },
  });
  expect(mock.deleted).toEqual([]);
});

it("reports not found for a development in another organization", async () => {
  mock.development = null;
  expect(await archiveDevelopment(id)).toMatchObject({
    success: false,
    error: { code: "RESOURCE_NOT_FOUND" },
  });
  expect(mock.deleted).toEqual([]);
});

it("refuses without the permission", async () => {
  vi.mocked(requirePermission).mockRejectedValueOnce(new Error("Forbidden"));
  await expect(archiveDevelopment(id)).rejects.toThrow("Forbidden");
  expect(mock.locks).toEqual([]);
  expect(mock.deleted).toEqual([]);
});
