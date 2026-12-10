import { PgDialect } from "drizzle-orm/pg-core";
import { expect, it } from "vitest";
import { users } from "@/db/schema";
import { userRoleNames } from "./assignment";

it("never lets the user's id bind to a role's id", () => {
  const text = new PgDialect().sqlToQuery(userRoleNames(users.id)).sql;
  // A query on users alone writes the user as a bare "id"; the only id inside is renamed.
  expect(text).toContain(`join (select "id" as role_id, name from roles) r using (role_id)`);
  expect(text).not.toMatch(/r\.id\b/);
});
