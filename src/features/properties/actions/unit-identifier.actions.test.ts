import { beforeEach, expect, it, vi } from "vitest";
import { floors, parkingSlots, properties } from "@/db/schema";
import { applyIdentifiersToAllFloors } from "./unit-identifier.actions";

const propertyId = "88f50ab3-567a-4a37-9271-eaa92a221995";
const fixture = vi.hoisted(() => ({
  names: ["L2", "L3"],
  writes: [] as { table: unknown; values: Record<string, unknown> }[],
}));
vi.mock("@/db", () => ({
  db: {
    transaction: async (work: (tx: unknown) => unknown) => {
      const query = (rows: unknown[]) => {
        const chain = {
          where: () => chain,
          for: () => chain,
          then: (resolve: (rows: unknown[]) => unknown) => Promise.resolve(rows).then(resolve),
        };
        return chain;
      };
      return work({
        select: () => ({
          from: (table: unknown) =>
            query(
              table === properties
                ? [
                    {
                      numbering: {
                        style: "number",
                        parking: "custom",
                        parkingNames: fixture.names,
                        endings: [],
                        skipFloors: [],
                      },
                    },
                  ]
                : table === floors
                  ? [
                      { id: "f1", level: 1, label: "1st Floor" },
                      { id: "f2", level: 2, label: "2nd Floor" },
                    ]
                  : table === parkingSlots
                    ? [
                        { id: "p2", floorId: "f2", code: "P2" },
                        { id: "p1", floorId: "f1", code: "P1" },
                      ]
                    : [],
            ),
        }),
        update: (table: unknown) => ({
          set: (values: Record<string, unknown>) => ({
            where: async () => {
              fixture.writes.push({ table, values });
            },
          }),
        }),
        insert: () => ({ values: async () => {} }),
      });
    },
  },
}));
vi.mock("@/lib/permissions/authorization", () => ({
  requirePermission: async () => ({ organizationId: "org", userId: "user" }),
}));
vi.mock("../queries/property-scope.queries", () => ({ canWriteProperty: async () => true }));
vi.mock("../lib/revalidate-property", () => ({ revalidateProperty: vi.fn() }));
vi.mock("@/lib/logger", () => ({ logError: vi.fn() }));
beforeEach(() => {
  fixture.names = ["L2", "L3"];
  fixture.writes = [];
});

it("assigns exact parking names across floors and returns the saved names for the open plan", async () => {
  const result = await applyIdentifiersToAllFloors(propertyId);
  expect(result.success && result.data.parkingRenames).toEqual([
    { id: "p1", code: "L2" },
    { id: "p2", code: "L3" },
  ]);
  expect(fixture.writes.map((write) => write.values.identifier)).toEqual([
    "~p1",
    "~p2",
    "L2",
    "L3",
  ]);
});

it("does not rename anything when there are too few custom parking names", async () => {
  fixture.names = ["L2"];
  const result = await applyIdentifiersToAllFloors(propertyId);
  expect(result.success).toBe(false);
  expect(fixture.writes).toEqual([]);
});
