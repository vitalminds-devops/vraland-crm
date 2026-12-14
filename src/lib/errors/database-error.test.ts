import { expect, it } from "vitest";
import { isUniqueViolation } from "./database-error";

it("spots a unique-key clash, plain or wrapped", () => {
  expect(isUniqueViolation({ code: "23505" })).toBe(true);
  expect(isUniqueViolation(new Error("query failed", { cause: { code: "23505" } }))).toBe(true);
});

it("leaves every other error alone", () => {
  expect(isUniqueViolation(new Error("connection refused"))).toBe(false);
  expect(isUniqueViolation({ code: "23503" })).toBe(false);
  expect(isUniqueViolation(null)).toBe(false);
});
