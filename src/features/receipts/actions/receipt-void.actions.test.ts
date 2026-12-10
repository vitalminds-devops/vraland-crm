import { expect, it, vi } from "vitest";

const fixture = vi.hoisted(() => ({
  reads: [] as unknown[][],
  updates: [] as unknown[],
  synced: 0,
}));
vi.mock("@/lib/permissions/authorization", () => ({
  requirePermission: async () => ({
    userId: "user",
    organizationId: "org",
    permissions: new Set(["billing.view", "billing.manage"]),
  }),
  canAccessResource: async () => true,
}));
vi.mock("@/lib/permissions/policy", () => ({ canManageBilling: () => true }));
vi.mock("@/features/billing/lib/billing-inventory", () => ({
  lockDealForInventory: async () => ({ id: "deal" }),
  syncBillingInventory: async () => (fixture.synced++, []),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/logger", () => ({ logError: vi.fn() }));
vi.mock("@/db", () => {
  const read = () => {
    const rows = fixture.reads.shift() ?? [];
    const chain = Object.assign(Promise.resolve(rows), {
      from: () => chain,
      where: () => chain,
      for: async () => rows,
    });
    return chain;
  };
  const tx = {
    select: read,
    update: () => ({
      set: (values: unknown) => ({ where: async () => void fixture.updates.push(values) }),
    }),
    insert: () => ({ values: async () => undefined }),
  };
  return { db: { transaction: async (work: (t: typeof tx) => unknown) => work(tx) } };
});

const { voidReceipt } = await import("./receipt-void.actions");
const id = "00000000-0000-4000-8000-000000000001";
const found = [{ dealId: "deal", contactId: "contact" }];

it("voids a waiting AR and releases the units it held", async () => {
  fixture.reads = [found, [{ paymentId: null }]];
  expect((await voidReceipt(id)).success).toBe(true);
  expect(fixture.updates).toEqual([{ voidedAt: expect.any(Date) }]);
  expect(fixture.synced).toBe(1);
});

it("refuses an AR already recorded as a payment", async () => {
  fixture.updates = [];
  fixture.reads = [found, [{ paymentId: "payment" }]];
  expect(await voidReceipt(id)).toMatchObject({ success: false });
  expect(fixture.updates).toEqual([]);
});
