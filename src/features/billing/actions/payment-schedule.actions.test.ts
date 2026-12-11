import { expect, it, vi } from "vitest";
import { billItems, billScheduleRows } from "@/db/schema";

const fixture = vi.hoisted(() => ({
  reads: [] as unknown[][],
  writes: [] as { kind: string; table: unknown; values?: unknown }[],
}));
vi.mock("@/lib/permissions/authorization", () => ({
  requireAuthorizationContext: async () => ({ userId: "user", organizationId: "org" }),
  canAccessResource: async () => true,
}));
vi.mock("@/lib/permissions/policy", () => ({ canManageBilling: () => true }));
vi.mock("@/lib/logger", () => ({ logError: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/db", () => {
  const read = () => {
    const rows = fixture.reads.shift() ?? [];
    const chain = Object.assign(Promise.resolve(rows), {
      from: () => chain,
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
        where: async () => void fixture.writes.push({ kind: "update", table, values }),
      }),
    }),
    delete: (table: unknown) => ({
      where: async () => void fixture.writes.push({ kind: "delete", table }),
    }),
    insert: (table: unknown) => ({
      values: async (values: unknown) =>
        void fixture.writes.push({ kind: "insert", table, values }),
    }),
  };
  return { db: { transaction: async (work: (t: typeof tx) => unknown) => work(tx) } };
});

const { savePaymentSchedule } = await import("./payment-schedule.actions");
const dealId = "00000000-0000-4000-8000-000000000001";
const billItemId = "00000000-0000-4000-8000-000000000002";
// A ₱10,000 line: no VAT, no MCC, no discount.
const reads = (previous: unknown[] = [], miscOnBalance = false) => [
  [{ id: "bill", reservationDiscount: "0" }],
  [
    {
      id: billItemId,
      unitPrice: "10000",
      vatRate: "0",
      miscellaneousFee: "0",
      miscOnBalance,
    },
  ],
  previous,
];
const rows = [
  { label: "Reservation", dueOn: "2026-12-04", amount: "4000" },
  { label: "Balance", dueOn: "2027-01-04", amount: "6000" },
];

it("refuses a schedule that doesn't add up to the line's total, and writes nothing", async () => {
  fixture.writes = [];
  fixture.reads = reads();
  const result = await savePaymentSchedule({
    dealId,
    billItemId,
    rows: [{ ...rows[0], amount: "3000" }, rows[1]],
  });
  expect(result).toMatchObject({
    success: false,
    error: { message: "The payments must add up to ₱10,000.00." },
  });
  expect(fixture.writes).toEqual([]);
});

it("saves the rows and where the line's MCC is paid", async () => {
  fixture.writes = [];
  fixture.reads = reads();
  expect(
    (await savePaymentSchedule({ dealId, billItemId, rows, miscOnBalance: true })).success,
  ).toBe(true);
  expect(fixture.writes.find((write) => write.table === billItems)?.values).toEqual({
    miscOnBalance: true,
  });
  expect(
    fixture.writes.find((write) => write.kind === "insert" && write.table === billScheduleRows)
      ?.values,
  ).toMatchObject([
    { billItemId, position: 0, label: "Reservation", amount: "4000.00" },
    { billItemId, position: 1, label: "Balance", amount: "6000.00" },
  ]);
});

it("changes nothing when the same schedule and placement are saved again", async () => {
  fixture.writes = [];
  fixture.reads = reads(
    rows.map((row) => ({ ...row, amount: `${row.amount}.00` })),
    false,
  );
  expect((await savePaymentSchedule({ dealId, billItemId, rows })).success).toBe(true);
  expect(fixture.writes).toEqual([]);
});

it("saves a schedule of ₱0 payments for a line priced at ₱0", async () => {
  fixture.writes = [];
  fixture.reads = [
    [{ id: "bill", reservationDiscount: "0" }],
    [{ id: billItemId, unitPrice: "0", vatRate: "0", miscellaneousFee: "0", miscOnBalance: false }],
    [],
  ];
  const result = await savePaymentSchedule({
    dealId,
    billItemId,
    rows: [{ label: "Month 1", dueOn: "2027-01-21", amount: "0" }],
  });
  expect(result.success).toBe(true);
  expect(
    (
      await savePaymentSchedule({
        dealId,
        billItemId,
        rows: [{ label: "Month 1", dueOn: "2027-01-21", amount: "-1" }],
      })
    ).success,
  ).toBe(false);
});
