import { expect, it } from "vitest";
import { lostDealSchema, stageChangeSchema } from "./deal.schema";

const id = "12345678-1234-4234-8234-123456789abc";

it("takes every loss note Mark lost accepts as the stage move's note", () => {
  const notes = "x".repeat(2000);
  expect(lostDealSchema.safeParse({ dealId: id, lostReasonId: id, notes }).success).toBe(true);
  expect(stageChangeSchema.safeParse({ dealId: id, stageId: id, note: notes }).success).toBe(true);
  expect(stageChangeSchema.safeParse({ dealId: id, stageId: id, note: `${notes}x` }).success).toBe(
    false,
  );
});
