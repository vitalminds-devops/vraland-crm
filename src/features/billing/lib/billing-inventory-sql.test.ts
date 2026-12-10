import { drizzle } from "drizzle-orm/node-postgres";
import { expect, it } from "vitest";
import { deals } from "@/db/schema";
import { reservationArWaiting } from "./billing-inventory";

it("matches waiting ARs to the deal read, not to their own ids, when reading deals alone", () => {
  const text = drizzle.mock().select({ receipt: reservationArWaiting }).from(deals).toSQL().sql;
  expect(text).toContain(`= "deals"."id"`);
});
