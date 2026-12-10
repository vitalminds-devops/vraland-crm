import { drizzle } from "drizzle-orm/node-postgres";
import { expect, it, vi } from "vitest";
import { users } from "@/db/schema";

// The module is server-only; its SQL helper is plain.
vi.mock("server-only", () => ({}));
const { brokerActive } = await import("./user-restore");

it("looks up the user's own team lead, not the team lead's, when reading users alone", () => {
  const text = drizzle
    .mock()
    .select({ brokerId: users.brokerId, active: brokerActive("org") })
    .from(users)
    .toSQL().sql;
  expect(text).toContain(`b."id" = "users"."broker_id"`);
});
