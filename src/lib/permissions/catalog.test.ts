import { expect, it } from "vitest";
import {
  isAdministratorRoleSlug,
  brokerAccessRoleSlugs,
  permissionModule,
  roleDataScopeDefaults,
  rolePermissionDefaults,
  type RoleSlug,
} from "./catalog";
import { resolveDataScope } from "./policy";

const defaultScope = (slug: RoleSlug) =>
  resolveDataScope({ permissions: new Set(rolePermissionDefaults[slug]) });

it("lets every broker-type role see its agents' records, and agents only their own", () => {
  for (const slug of brokerAccessRoleSlugs) expect(defaultScope(slug)).toBe("broker_team");
  expect(defaultScope("agent")).toBe("own");
});

it("gives every role the data access it had before it became a permission", () => {
  for (const slug of Object.keys(rolePermissionDefaults) as RoleSlug[])
    expect([slug, defaultScope(slug)]).toEqual([slug, roleDataScopeDefaults[slug]]);
});

it("grants document archive permission only to administrator roles by default", () => {
  for (const role of Object.keys(rolePermissionDefaults) as RoleSlug[]) {
    expect(new Set<string>(rolePermissionDefaults[role]).has("documents.archive")).toBe(
      isAdministratorRoleSlug(role),
    );
  }
});

it("files users and roles permissions under Settings", () => {
  expect(permissionModule("users.manage")).toBe("settings");
  expect(permissionModule("roles.manage")).toBe("settings");
  expect(permissionModule("deals.view")).toBe("deals");
  expect(permissionModule("retired.key")).toBe("retired");
});

it("shows unit owners to administrators, sales managers and master brokers by default", () => {
  const owners = (Object.keys(rolePermissionDefaults) as RoleSlug[]).filter((role) =>
    new Set<string>(rolePermissionDefaults[role]).has("properties.view_owners"),
  );
  expect(owners.sort()).toEqual(
    [
      "accounting-administrator",
      "administrator",
      "master-broker",
      "sales-administrator",
      "sales-manager",
      "super-administrator",
    ].sort(),
  );
});
