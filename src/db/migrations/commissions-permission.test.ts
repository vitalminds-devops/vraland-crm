import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import { permissionKeys, rolePermissionDefaults } from "@/lib/permissions/catalog";

it("adds Manage commissions and gives it to everyone who could manage roles", () => {
  expect(permissionKeys).toContain("settings.commissions");
  // New organizations: the same roles as Manage roles.
  for (const [role, keys] of Object.entries(rolePermissionDefaults))
    expect([role, (keys as readonly string[]).includes("settings.commissions")]).toEqual([
      role,
      (keys as readonly string[]).includes("roles.manage"),
    ]);
  const sql = readFileSync(resolve(__dirname, "0119_commissions_permission.sql"), "utf8");
  expect(sql).toContain(`VALUES ('settings.commissions', 'settings',`);
  // Existing roles and users with Manage roles keep commissions.
  expect(sql).toContain(`m."key" = 'roles.manage'`);
  expect(sql).toContain(`up."permission_key" = 'roles.manage'`);
  expect(sql.match(/ON CONFLICT/g)).toHaveLength(3);
});
