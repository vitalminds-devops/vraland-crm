import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";
import {
  isAdministratorRoleSlug,
  roleDataScopeDefaults,
  rolePermissionDefaults,
  roleLabels,
} from "@/lib/permissions/catalog";

it.each([
  ["sales-administrator", "0091_sales_administrator_role.sql"],
  ["accounting-administrator", "0092_accounting_administrator_role.sql"],
] as const)("adds %s with Administrator's access, in the catalog and %s", (slug, file) => {
  const sql = readFileSync(resolve(__dirname, file), "utf8");
  expect(rolePermissionDefaults[slug]).toEqual(rolePermissionDefaults.administrator);
  expect(roleDataScopeDefaults[slug]).toBe("organization");
  expect(isAdministratorRoleSlug(slug)).toBe(true);
  expect(sql).toContain(`'${roleLabels[slug]}', '${slug}'`);
  // Grants are copied from each organization's Administrator role as it is now.
  expect(sql.match(/WHERE a\."slug" = 'administrator'/g)).toHaveLength(2);
});
