import { expect, it, vi } from "vitest";

const fixture = vi.hoisted(() => ({ permissions: new Set<string>(), dbUsed: false }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/permissions/authorization", () => ({
  requirePermission: async () => ({
    userId: "user",
    organizationId: "org",
    roles: [],
    permissions: fixture.permissions,
  }),
  canAccessResource: async () => true,
}));
vi.mock("@/db", () => ({
  db: new Proxy(
    {},
    {
      get: () => {
        fixture.dbUsed = true;
        throw new Error("The database should not be reached.");
      },
    },
  ),
}));

const { getDealCts, getDealCtsHeader } = await import("./deal-cts.queries");
const { listCtsReady } = await import("./cts-ready.queries");

it("keeps contracts, which print the bill and TIN, from anyone without View billing", async () => {
  fixture.permissions = new Set(["deals.view"]);
  const id = "00000000-0000-4000-8000-000000000001";
  expect(await getDealCts(id)).toBeNull();
  expect(await getDealCtsHeader(id)).toBeNull();
  expect(await listCtsReady({})).toEqual([]);
  expect(fixture.dbUsed).toBe(false);
});
