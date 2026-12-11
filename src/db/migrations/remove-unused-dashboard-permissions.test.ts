import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { permissionKeys } from "@/lib/permissions/catalog";

it("retires the dashboard permissions no panel used, from the catalog and the database", () => {
  for (const key of ["dashboard.view_summary", "dashboard.view_activity"])
    expect(permissionKeys as readonly string[]).not.toContain(key);
  const sql = readFileSync(
    resolve(__dirname, "0120_remove_unused_dashboard_permissions.sql"),
    "utf8",
  );
  expect(sql).toContain(
    `DELETE FROM "user_permissions" WHERE "permission_key" IN ('dashboard.view_summary', 'dashboard.view_activity')`,
  );
  expect(sql).toContain(
    `DELETE FROM "permissions" WHERE "key" IN ('dashboard.view_summary', 'dashboard.view_activity')`,
  );
});
