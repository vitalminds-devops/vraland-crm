import { expect, it } from "vitest";
import { commissionBulkRecalculationSchema } from "./deal.schema";

it("accepts a date range and refuses one that ends before it starts", () => {
  expect(
    commissionBulkRecalculationSchema.safeParse({ from: "2026-01-01", to: "2026-12-23" }).success,
  ).toBe(true);
  expect(
    commissionBulkRecalculationSchema.safeParse({ from: "2026-01-01", to: "2026-01-01" }).success,
  ).toBe(true);
  expect(
    commissionBulkRecalculationSchema.safeParse({ from: "2026-12-23", to: "2026-01-01" }).success,
  ).toBe(false);
  expect(commissionBulkRecalculationSchema.safeParse({ from: "", to: "2026-01-01" }).success).toBe(
    false,
  );
});
