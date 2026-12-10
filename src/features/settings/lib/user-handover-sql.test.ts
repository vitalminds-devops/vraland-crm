import { drizzle } from "drizzle-orm/node-postgres";
import { expect, it } from "vitest";
import { users } from "@/db/schema";
import { holdsBrokerRole } from "./user-handover";

it("checks the receiver's own roles, not the roles' ids, when reading users alone", () => {
  const text = drizzle
    .mock()
    .select({ id: users.id, canBroker: holdsBrokerRole("org") })
    .from(users)
    .toSQL().sql;
  expect(text).toContain(`= "users"."id"`);
});
