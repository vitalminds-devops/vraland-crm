import { expect, it, vi } from "vitest";
import { payments } from "@/db/schema";

const fixture = vi.hoisted(() => ({
  reads: [] as unknown[][],
  updates: [] as unknown[],
  revalidated: [] as string[],
}));
vi.mock("@/lib/permissions/authorization", () => ({
  requireAuthorizationContext: async () => ({ userId: "user", organizationId: "org" }),
  canAccessResource: async () => true,
}));
vi.mock("@/lib/permissions/policy", () => ({ canManageBilling: () => true }));
vi.mock("@/lib/logger", () => ({ logError: vi.fn() }));
vi.mock("next/cache", () => ({
  revalidatePath: (path: string) => void fixture.revalidated.push(path),
}));
vi.mock("@/db", () => {
  const read = () => {
    const rows = fixture.reads.shift() ?? [];
    const chain = Object.assign(Promise.resolve(rows), {
      from: () => chain,
      innerJoin: () => chain,
      where: () => chain,
      orderBy: () => chain,
      for: () => chain,
    });
    return chain;
  };
  const tx = {
    select: read,
    update: (table: unknown) => ({
      set: (values: unknown) => ({
        where: async () => void fixture.updates.push({ table, values }),
      }),
    }),
    insert: () => ({ values: async () => undefined }),
  };
  return { db: { transaction: async (work: (t: typeof tx) => unknown) => work(tx) } };
});

const { assignPayment } = await import("./payment-assignment.actions");
const paymentId = "00000000-0000-4000-8000-000000000001";
const billItemId = "00000000-0000-4000-8000-000000000002";
const payment = {
  id: paymentId,
  billId: "bill",
  billItemId: null,
  amount: "1000",
  dealId: "deal",
  reservationDiscount: "0",
};
const line = { id: billItemId, unitPrice: "5000", vatRate: "0", miscellaneousFee: "0" };

it("leaves a payment alone when it was removed while being moved", async () => {
  fixture.updates = [];
  // The payment, the bill's lock, then the payment read again under the lock: gone.
  fixture.reads = [[payment], [{ id: "bill" }], []];
  expect(await assignPayment({ paymentId, billItemId })).toMatchObject({ success: false });
  expect(fixture.updates).toEqual([]);
});

it("moves a payment to the unit and refreshes Paperwork, where its AR names the unit", async () => {
  fixture.updates = [];
  fixture.revalidated = [];
  fixture.reads = [[payment], [{ id: "bill" }], [{ id: paymentId }], [line], [{ paid: "0" }]];
  expect((await assignPayment({ paymentId, billItemId })).success).toBe(true);
  expect(fixture.updates).toEqual([{ table: payments, values: { billItemId } }]);
  expect(fixture.revalidated).toContain("/paperwork");
});
