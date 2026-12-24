import { beforeEach, expect, it, vi } from "vitest";
import { eq, type SQL } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";
import { deals } from "@/db/schema";
import { getAgentReport } from "./report.queries";

const fixture = vi.hoisted(() => ({
  rows: [] as unknown[][],
  conditions: [] as SQL[],
  organizationWide: true,
}));
vi.mock("@/db", () => ({
  db: {
    select: () => {
      const rows = fixture.rows.shift() ?? [];
      const query = {
        from: () => query,
        innerJoin: () => query,
        leftJoin: () => query,
        where: (condition: SQL) => {
          fixture.conditions.push(condition);
          return query;
        },
        limit: () => query,
        groupBy: () => query,
        orderBy: () => query,
        then: (resolve: (value: unknown[]) => unknown) => Promise.resolve(rows).then(resolve),
      };
      return query;
    },
  },
}));
vi.mock("@/lib/permissions/authorization", () => ({
  requirePermission: async () => ({ organizationId: "organization-1", userId: "ana" }),
}));
vi.mock("@/lib/permissions/policy", () => ({
  hasOrganizationWideAccess: () => fixture.organizationWide,
  hasPermission: () => false,
}));
vi.mock("@/lib/permissions/scope", () => ({
  scopedAgentCondition: () => eq(deals.agentUserId, "ana"),
  contactScopeCondition: () => eq(deals.agentUserId, "ana"),
  dealScopeCondition: () => eq(deals.agentUserId, "ana"),
}));
beforeEach(() => {
  fixture.conditions = [];
  fixture.organizationWide = true;
});

it.each(["strings", "numbers", "missing"])(
  "normalizes %s into numeric agent metrics",
  async (kind) => {
    const value = (count: number) => (kind === "strings" ? String(count) : count);
    fixture.rows = [
      [{ currency: "PHP" }],
      [], // Scoped user subquery.
      [
        { id: "ana", firstName: "Ana", lastName: "Santos", current: true },
        { id: "leo", firstName: "Leo", lastName: "Reyes", current: true },
      ],
      [], // Super administrator exclusion subquery.
      kind === "missing"
        ? []
        : [
            { userId: "ana", leads: value(20), activeLeads: value(13) },
            { userId: "leo", leads: value(10), activeLeads: value(3) },
          ],
      kind === "missing"
        ? []
        : [
            { userId: "ana", deals: value(5), closed: value(2), sales: "2000000" },
            { userId: "leo", deals: value(3), closed: value(0), sales: "0" },
          ],
      [],
    ];
    const { agents } = await getAgentReport({ from: "2026-01-01", to: "2026-12-07" });
    expect(agents).toHaveLength(2);
    expect(agents.reduce((sum, agent) => sum + agent.activeLeads, 0)).toBe(
      kind === "missing" ? 0 : 16,
    );
    expect(agents.reduce((sum, agent) => sum + agent.closedDeals, 0)).toBe(
      kind === "missing" ? 0 : 2,
    );
    expect(agents[0].deals).toBe(kind === "missing" ? 0 : 5);
    expect(agents[1].closedDeals).toBe(0);
    expect(agents[0].soldUnits).toBe(0);
    expect(agents[0].soldUnitsByType).toEqual([]);
  },
);

it("totals sold units by type and applies the report period, agent and access scope", async () => {
  fixture.organizationWide = false;
  fixture.rows = [
    [{ currency: "PHP" }],
    [],
    [{ id: "ana", firstName: "Ana", lastName: "Santos", current: true }],
    [],
    [],
    [{ userId: "ana", deals: "2", closed: "2", sales: "1000000" }],
    [],
    [
      { userId: "ana", type: "Studio", count: "3" },
      { userId: "ana", type: "2BR", count: 2 },
      { userId: "ana", type: "Unspecified", count: 1 },
    ],
  ];
  const { agents } = await getAgentReport({
    from: "2026-01-01",
    to: "2026-12-07",
    agent: "ana",
    sold: "won",
  });
  expect(agents[0].soldUnits).toBe(6);
  expect(agents[0].soldUnitsByType).toEqual([
    { type: "Studio", count: 3 },
    { type: "2BR", count: 2 },
    { type: "Unspecified", count: 1 },
  ]);
  // The units-sold query: the one that checks the units' properties.
  const query = fixture.conditions
    .map((condition) => new PgDialect().sqlToQuery(condition))
    .find((each) => each.sql.includes('"properties"."organization_id"'))!;
  expect(query.params).toEqual(
    expect.arrayContaining(["organization-1", "won", "sale", "2026-01-01", "2026-12-08", "ana"]),
  );
  expect(query.sql).toContain('"deals"."deleted_at" is null');
  expect(query.sql).toContain('"properties"."organization_id"');
  expect(query.params.filter((value) => value === "ana")).toHaveLength(2);
});

it("leaves sales and collected out for someone who can't see billing", async () => {
  const report = await getAgentReport({ from: "2026-01-01", to: "2026-12-07" });
  expect(report.canSeeBilling).toBe(false);
  for (const agent of report.agents) {
    expect(agent.sales).toBeNull();
    expect(agent.collected).toBeNull();
  }
});

it("adds each person's own commission on opportunities won in the period", async () => {
  // In order: currency, the scoped users, people, the super administrators left out, leads, deals,
  // activities, units sold (payments are skipped without View billing), then commissions.
  fixture.rows = [
    [{ currency: "PHP" }],
    [],
    [{ id: "ana", firstName: "Ana", lastName: "Santos", current: true }],
    [],
    [],
    [],
    [],
    [],
    [{ userId: "ana", commission: "54000.00" }],
  ];
  const { agents } = await getAgentReport({ from: "2026-01-01", to: "2026-12-07" });
  expect(agents.find((agent) => agent.id === "ana")?.commission).toBe(54000);
});
