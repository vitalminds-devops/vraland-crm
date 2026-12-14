import { drizzle } from "drizzle-orm/node-postgres";
import { expect, it, vi } from "vitest";
import { contacts, deals, tasks } from "@/db/schema";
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

const scopeFor = (permissions: string[]) =>
  dashboardScope({
    organizationId: "org",
    userId: "broker",
    roles: [],
    permissions: new Set(permissions),
  } as unknown as Parameters<typeof dashboardScope>[0]);
const taskSql = (permissions: string[]) =>
  drizzle.mock().select({ id: tasks.id }).from(tasks).where(scopeFor(permissions).taskScope).toSQL()
    .sql;

it("shows a broker their team's tasks, as the Tasks page does", () => {
  const text = taskSql(["records.view_team"]);
  expect(text).toContain(`"broker_id" = $`);
  expect(text).toContain(`"assigned_user_id" in (select`);
});

it("shows an agent only their own tasks", () => {
  const text = taskSql(["records.view_own"]);
  expect(text).toContain(`"assigned_user_id" = $`);
  expect(text).not.toContain(`"broker_id"`);
});

it("counts every contact created, archived ones included, so a past period never shrinks", () => {
  const text = drizzle
    .mock()
    .select({ id: contacts.id })
    .from(contacts)
    .where(scopeFor(["records.view_all"]).newContactCondition)
    .toSQL().sql;
  expect(text).toContain(`"organization_id" = $`);
  expect(text).not.toContain(`"deleted_at"`);
});
