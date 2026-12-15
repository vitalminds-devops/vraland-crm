import { expect, it, vi } from "vitest";
import type { AuthorizationContext } from "@/lib/permissions/policy";
import { getUnitOwners } from "./unit-owners.queries";

vi.mock("server-only", () => ({}));
const select = vi.hoisted(() => vi.fn());
vi.mock("@/db", () => ({ db: { select } }));

it("reads no owners for a viewer without See unit owners", async () => {
  const context = { organizationId: "org", permissions: new Set(["properties.view"]) };
  expect(await getUnitOwners(context as unknown as AuthorizationContext, "property")).toEqual({});
  expect(select).not.toHaveBeenCalled();
});
