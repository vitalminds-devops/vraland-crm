import { expect, it, vi } from "vitest";

const fixture = vi.hoisted(() => ({ permissions: new Set<string>(), dbUsed: false }));
vi.mock("@/lib/permissions/authorization", () => ({
  requirePermission: async () => ({
    authUserId: "auth",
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
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/logger", () => ({ logError: vi.fn() }));

const { generateReceipt } = await import("./receipt.actions");

it("refuses Generate AR to someone who can manage but not see billing", async () => {
  fixture.permissions = new Set(["billing.manage"]);
  const result = await generateReceipt({
    contactId: "00000000-0000-4000-8000-000000000001",
    amount: "15000",
    method: "cash",
    paidOn: "2026-12-01",
  });
  expect(result).toMatchObject({ success: false });
  expect(fixture.dbUsed).toBe(false);
});
