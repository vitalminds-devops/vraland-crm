import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { beforeEach, expect, it } from "vitest";
import { computeDealsCommissions, recordDealCommissions } from "./record-commissions";

type Tx = Parameters<typeof recordDealCommissions>[0];

// Selects in call order: the units' listed price, the bill, then (together) role holders, roles
// and commission links, then (only with a target incentive) the sale's win date and the people's
// won sales from that month on. `wins` are earlier wins this month, made into such rows.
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
    [{ dealId: "deal", price: listedPrice, unpriced: listedUnpriced }],
    billNet === null ? [] : [{ dealId: "deal", net: billNet }],
    [
      { userId: "seller", roleId: "agent" },
      { userId: "broker", roleId: "broker" },
    ],
    roleRows,
    [{ roleId: "agent", parentRoleId: "broker", sellerRate: "2", parentRate: "1" }],
    [{ id: "deal", wonOn: "2026-10-15" }],
    wins.flatMap(({ userId, wins: count }) =>
      Array.from({ length: count }, (_, n) => ({
        userId,
        dealId: `won-${n}`,
        wonOn: "2026-10-02",
      })),
    ),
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
  const setWins = (rows: Record<string, unknown>[]) => void (results[results.length - 1] = rows);
  return {
    tx: tx as unknown as Tx,
    inserted,
    updates,
    conditions,
    locks,
    setWins,
    selects: () => index,
  };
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

it("counts only earlier wins of the sale's own month, by date then id", async () => {
  const roles = [
    {
      id: "agent",
      name: "Agent",
      rate: "3",
      incentiveType: "target",
      incentiveAmount: "10000",
      incentiveTarget: 2,
    },
    { id: "broker", name: "Broker", rate: "5" },
  ];
  // Won Oct 15. Earlier in October: one win (counts). September, a later October day and the same
  // day with a higher id don't count; the same day with a lower id does.
  const earlier = [
    { userId: "seller", dealId: "a", wonOn: "2026-10-03" },
    { userId: "seller", dealId: "b", wonOn: "2026-09-30" },
    { userId: "seller", dealId: "c", wonOn: "2026-10-20" },
    { userId: "seller", dealId: "z", wonOn: "2026-10-15" },
  ];
  fake = fakeTx("2300000", null, 0, roles, []);
  // Replace the made-up wins with these exact rows.
  fake.setWins(earlier);
  await recordDealCommissions(fake.tx, deal);
  // One earlier win: this is the 2nd, the target, so the bonus is paid.
  expect(fake.inserted[0]).toMatchObject({ incentive: "10000.00" });

  fake = fakeTx("2300000", null, 0, roles, []);
  fake.setWins([...earlier, { userId: "seller", dealId: "a2", wonOn: "2026-10-15" }]);
  await recordDealCommissions(fake.tx, deal);
  // "a2" sorts before "deal" on the same day, so this is the 3rd win: past the target.
  expect(fake.inserted[0]).toMatchObject({ incentive: "0.00" });
});

it("locks each person's commission count, in a fixed order, before counting", async () => {
  await recordDealCommissions(fake.tx, deal);
  expect(fake.locks).toEqual(["commission:broker", "commission:seller"]);
});

it("works out many sales with the same few queries as one", async () => {
  const { organizationId, ...first } = deal;
  const result = await computeDealsCommissions(fake.tx, organizationId, [
    first,
    { ...first, dealId: "deal2", amount: "1000000" },
  ]);
  // Listed prices, bills, role holders, roles and links: five reads for any number of sales.
  expect(fake.selects()).toBe(5);
  expect(result.get("deal")?.[0]).toMatchObject({ baseAmount: "2300000.00" });
  // No bill or listed price for the second: its own value.
  expect(result.get("deal2")?.[0]).toMatchObject({ baseAmount: "1000000.00", amount: "20000.00" });
});
