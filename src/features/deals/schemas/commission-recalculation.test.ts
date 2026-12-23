import { expect, it } from "vitest";
import { commissionBulkRecalculationSchema } from "./deal.schema";

const valid = {
  from: "2026-01-01",
  to: "2026-12-23",
  dealIds: ["f15a950b-1111-4222-8333-444455556666"],
  reason: "Corrected License Broker rate",
};

it("accepts picked sales with dates and a reason", () => {
  expect(commissionBulkRecalculationSchema.safeParse(valid).success).toBe(true);
  expect(commissionBulkRecalculationSchema.safeParse({ ...valid, to: valid.from }).success).toBe(
    true,
  );
});

it("refuses a backwards range, no sales or no reason", () => {
  for (const bad of [
    { ...valid, from: "2026-12-23", to: "2026-01-01" },
    { ...valid, dealIds: [] },
    { ...valid, reason: "  " },
    { ...valid, from: "" },
  ])
    expect(commissionBulkRecalculationSchema.safeParse(bad).success).toBe(false);
});
