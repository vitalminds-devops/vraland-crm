import { drizzle } from "drizzle-orm/node-postgres";
import { expect, it } from "vitest";
import { roles } from "@/db/schema";
import { roleMemberCount } from "./role-members";

it("counts the members of the role read, not of a user id, when reading roles alone", () => {
  const text = drizzle.mock().select({ members: roleMemberCount }).from(roles).toSQL().sql;
  expect(text).toContain(`= "roles"."id"`);
});
