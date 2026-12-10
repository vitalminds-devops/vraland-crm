import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { rolePermissionDefaults } from "@/lib/permissions/catalog";

it("lets Master Broker and Sales Manager see billing, but not change it", () => {
  for (const role of ["master-broker", "sales-manager"] as const) {
    const keys = rolePermissionDefaults[role] as readonly string[];
    expect(keys).toContain("billing.view");
    expect(keys).not.toContain("billing.manage");
  }
  const sql = readFileSync(resolve(__dirname, "0118_billing_view_for_leads.sql"), "utf8");
  expect(sql).toContain(`p."key" = 'billing.view'`);
  expect(sql).toContain(`r."slug" IN ('master-broker', 'sales-manager')`);
  expect(sql).toContain("ON CONFLICT DO NOTHING");
});
