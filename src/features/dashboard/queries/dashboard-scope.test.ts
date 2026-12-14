import { drizzle } from "drizzle-orm/node-postgres";
import { expect, it, vi } from "vitest";
import { deals } from "@/db/schema";
import { dashboardScope } from "./dashboard-scope.queries";

vi.mock("@/db", () => ({ db: {} }));

it("adds up sales in the organization's currency, comparing each opportunity's own", () => {
  const { inOrganizationCurrency } = dashboardScope({
    organizationId: "org",
    userId: "user",
    roles: ["administrator"],
    permissions: new Set(["deals.view"]),
  } as unknown as Parameters<typeof dashboardScope>[0]);
  const query = drizzle.mock().select({ id: deals.id }).from(deals).where(inOrganizationCurrency);
  const { sql, params } = query.toSQL();
  // The opportunity's own currency against the organization's.
  expect(sql).toContain(
    `where "deals"."currency" = (select o.currency from organizations o where o.id = $1)`,
  );
  expect(params).toEqual(["org"]);
});
