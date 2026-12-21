import { beforeEach, expect, it, vi } from "vitest";
import { archiveUnitType } from "./unit-type.actions";

const typeId = "88f50ab3-567a-4a37-9271-eaa92a221995";

const db = vi.hoisted(() => ({ unitsUsing: 0, archived: false }));
vi.mock("@/db", () => {
  // Every query chains; awaiting one resolves to what the step needs.
  const query = (rows: () => unknown[]): unknown =>
    new Proxy(
      {},
      {
        get: (_, key) =>
          key === "then"
            ? (resolve: (value: unknown) => void) => resolve(rows())
            : () => query(rows),
      },
    );
  return {
    db: {
      select: () => query(() => [{ id: typeId, propertyId: "property", name: "2BR" }]),
      transaction: async (work: (tx: unknown) => unknown) =>
        work({
          select: (columns: Record<string, unknown>) =>
            query(() => ("value" in columns ? [{ value: db.unitsUsing }] : [{ id: typeId }])),
          update: () => ({
            set: (v: { archivedAt?: Date }) => ({
              where: async () => void (db.archived = v.archivedAt instanceof Date),
            }),
          }),
          insert: () => ({ values: async () => {} }),
        }),
    },
  };
});
vi.mock("@/lib/logger", () => ({ logError: vi.fn() }));
vi.mock("@/lib/permissions/authorization", () => ({
  requirePermission: async () => ({ organizationId: "org", userId: "user" }),
}));
vi.mock("../queries/property-scope.queries", () => ({ canWriteProperty: async () => true }));
vi.mock("../lib/revalidate-property", () => ({ revalidateProperty: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

beforeEach(() => {
  db.unitsUsing = 0;
  db.archived = false;
});

it("refuses to archive a unit type while units use it, saying how many", async () => {
  db.unitsUsing = 12;
  const result = await archiveUnitType(typeId);
  expect(!result.success && result.error.message).toBe(
    "12 units use 2BR. Remove them in Design floor or give them another type first.",
  );
  expect(db.archived).toBe(false);
});

it("archives a unit type nobody uses, and refuses a malformed id", async () => {
  expect((await archiveUnitType(typeId)).success).toBe(true);
  expect(db.archived).toBe(true);
  expect((await archiveUnitType("not-an-id")).success).toBe(false);
});
