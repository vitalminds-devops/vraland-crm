import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { beforeEach, expect, it } from "vitest";
import { recordDealCommissions } from "./record-commissions";

type Tx = Parameters<typeof recordDealCommissions>[0];

// Selects in call order: the units' listed price, the bill, then (together) role holders, roles and commission links, then
// (only with a target incentive) each user's earlier wins this month.
function fakeTx(
  billNet: string | null,
  listedPrice: string | null = null,
  listedUnpriced = 0,
  roleRows: Record<string, unknown>[] = [
    { id: "agent", name: "Agent", rate: "3" },
    { id: "broker", name: "Broker", rate: "5" },
  ],
  wins: { userId: string; wins: number }[] = [],
) {
  const inserted: Record<string, unknown>[] = [];
  const conditions: SQL[] = [];
  const locks: unknown[] = [];
  const updates: Record<string, unknown>[] = [];
  const results = [
    [{ price: listedPrice, unpriced: listedUnpriced }],
    billNet === null ? [] : [{ net: billNet }],
    [
      { userId: "seller", roleId: "agent" },
      { userId: "broker", roleId: "broker" },
    ],
    roleRows,
    [{ roleId: "agent", parentRoleId: "broker", sellerRate: "2", parentRate: "1" }],
    [{ wonOn: "2026-10-15" }],
    wins,
  ];
  let index = 0;
  const tx = {
    delete: () => ({ where: async () => {} }),
    execute: async (query: SQL) => void locks.push(new PgDialect().sqlToQuery(query).params[0]),
    select: () => {
      const rows = results[index++];
      const query = {
        from: () => query,
        where: (condition: SQL) => {
          conditions.push(condition);
          return query;
        },
        innerJoin: () => query,
        leftJoin: () => query,
        groupBy: () => query,
        then: (resolve: (rows: unknown[]) => unknown) => Promise.resolve(rows).then(resolve),
      };
      return query;
    },
    insert: () => ({
      values: async (rows: Record<string, unknown>[]) => void inserted.push(...rows),
    }),
    update: () => ({
      set: (value: Record<string, unknown>) => {
        updates.push(value);
        return { where: async () => {} };
      },
    }),
  };
  return { tx: tx as unknown as Tx, inserted, updates, conditions, locks };
}

const deal = {
  organizationId: "org",
  dealId: "deal",
  amount: "9999999",
  sellerUserId: "seller",
  brokerUserId: "broker",
};

let fake: ReturnType<typeof fakeTx>;
beforeEach(() => {
  fake = fakeTx("2300000");
});

it("pays on the billed net price, not the deal value, and totals the expected commission", async () => {
  await recordDealCommissions(fake.tx, deal);
  expect(fake.inserted).toEqual([
    expect.objectContaining({
      userId: "seller",
      rate: "2.00",
      baseAmount: "2300000.00",
      amount: "46000.00",
    }),
    expect.objectContaining({
      userId: "broker",
      rate: "1.00",
      baseAmount: "2300000.00",
      amount: "23000.00",
    }),
  ]);
  expect(fake.updates).toEqual([{ expectedCommission: "69000.00" }]);
});

it("falls back to the deal value when there is no bill", async () => {
  fake = fakeTx(null);
  await recordDealCommissions(fake.tx, { ...deal, amount: "1000000" });
  expect(fake.inserted[0]).toMatchObject({ baseAmount: "1000000.00", amount: "20000.00" });
});

it("pays a broker who sold their own deal once, at their seller rate", async () => {
  await recordDealCommissions(fake.tx, { ...deal, brokerUserId: "seller" });
  expect(fake.inserted).toEqual([expect.objectContaining({ userId: "seller", rate: "3.00" })]);
});

it("records nothing without a seller or a positive base", async () => {
  await recordDealCommissions(fake.tx, { ...deal, sellerUserId: null });
  fake = fakeTx("0");
  await recordDealCommissions(fake.tx, { ...deal, amount: null });
  expect(fake.inserted).toEqual([]);
  expect(fake.updates).toEqual([]);
});

it("adds each role's incentive to its share and to the expected commission", async () => {
  fake = fakeTx("2300000", null, 0, [
    { id: "agent", name: "Agent", rate: "3", incentiveType: "fixed", incentiveAmount: "5000" },
    { id: "broker", name: "Broker", rate: "5", incentiveType: "percent", incentiveAmount: "0.5" },
  ]);
  await recordDealCommissions(fake.tx, deal);
  expect(fake.inserted).toEqual([
    expect.objectContaining({ userId: "seller", amount: "51000.00", incentive: "5000.00" }),
    expect.objectContaining({ userId: "broker", amount: "34500.00", incentive: "11500.00" }),
  ]);
  expect(fake.updates).toEqual([{ expectedCommission: "85500.00" }]);
});

it("pays a target bonus on the win that reaches it this month", async () => {
  const roles = [
    {
      id: "agent",
      name: "Agent",
      rate: "3",
      incentiveType: "target",
      incentiveAmount: "10000",
      incentiveTarget: 3,
    },
    { id: "broker", name: "Broker", rate: "5" },
  ];
  fake = fakeTx("2300000", null, 0, roles, [{ userId: "seller", wins: 2 }]);
  await recordDealCommissions(fake.tx, deal);
  expect(fake.inserted[0]).toMatchObject({ amount: "56000.00", incentive: "10000.00" });

  fake = fakeTx("2300000", null, 0, roles, [{ userId: "seller", wins: 3 }]);
  await recordDealCommissions(fake.tx, deal);
  expect(fake.inserted[0]).toMatchObject({ amount: "46000.00", incentive: "0.00" });
});

it("pays on the units' listed price before the billed price", async () => {
  fake = fakeTx("5050000", "2300000");
  await recordDealCommissions(fake.tx, deal);
  expect(fake.inserted[0]).toMatchObject({ baseAmount: "2300000.00", amount: "46000.00" });
});

it("uses the billed price when any unit has no listed price", async () => {
  fake = fakeTx("5050000", "2300000", 1);
  await recordDealCommissions(fake.tx, deal);
  expect(fake.inserted[0]).toMatchObject({ baseAmount: "5050000.00" });
});

it("counts earlier wins in the sale's own win month, not when rows were saved", async () => {
  const roles = [
    {
      id: "agent",
      name: "Agent",
      rate: "3",
      incentiveType: "target",
      incentiveAmount: "1",
      incentiveTarget: 1,
    },
    { id: "broker", name: "Broker", rate: "5" },
  ];
  fake = fakeTx("2300000", null, 0, roles, []);
  await recordDealCommissions(fake.tx, deal);
  const { sql, params } = new PgDialect().sqlToQuery(fake.conditions.at(-1)!);
  expect(sql).toContain('"deals"."actual_close_date" >=');
  expect(sql).not.toContain("created_at");
  // From the 1st of October, before the sale's own date (or the same day with a lower id).
  expect(params).toEqual(expect.arrayContaining(["2026-10-01", "2026-10-15", "deal"]));
});

it("locks each person's commission count, in a fixed order, before counting", async () => {
  await recordDealCommissions(fake.tx, deal);
  expect(fake.locks).toEqual(["commission:broker", "commission:seller"]);
});
