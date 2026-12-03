import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import {
  roleDataScopeDefaults,
  rolePermissionDefaults,
  roleLabels,
} from "@/lib/permissions/catalog";

const sql = readFileSync(resolve(__dirname, "0091_sales_administrator_role.sql"), "utf8");

it("adds Sales Administrator with Administrator's access, in the catalog and the migration", () => {
  expect(rolePermissionDefaults["sales-administrator"]).toEqual(
    rolePermissionDefaults.administrator,
  );
  expect(roleDataScopeDefaults["sales-administrator"]).toBe("organization");
  expect(sql).toContain(`'${roleLabels["sales-administrator"]}', 'sales-administrator'`);
  // Grants are copied from each organization's Administrator role as it is now.
  expect(sql.match(/WHERE a\."slug" = 'administrator'/g)).toHaveLength(2);
});
