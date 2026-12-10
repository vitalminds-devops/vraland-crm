import { expect, it } from "vitest";
import { receiptSchema } from "./receipt.schema";

const valid = {
  contactId: "00000000-0000-4000-8000-000000000001",
  amount: "15000",
  method: "bank_transfer",
  paidOn: "2026-12-01",
};

it("accepts an AR with only the payment filled in", () => {
  expect(receiptSchema.parse(valid)).toMatchObject({
    amount: 15000,
    bank: "",
    developmentId: null,
    unitIds: [],
  });
});

it.each([
  ["no amount", { amount: "0" }],
  ["more than centavos", { amount: "1.005" }],
  ["an unknown method", { method: "gcash" }],
  ["a future payment date", { paidOn: "2999-01-01" }],
  ["an unknown payment type", { classification: "deposit" }],
  ["a monthly payment, which is recorded on the bill", { classification: "monthly" }],
  ["a full payment, which is recorded on the bill", { classification: "full_payment" }],
])("refuses %s", (_, change) => {
  expect(receiptSchema.safeParse({ ...valid, ...change }).success).toBe(false);
});

it("needs the tower when units or parking are picked", () => {
  const unit = "00000000-0000-4000-8000-000000000002";
  expect(receiptSchema.safeParse({ ...valid, unitIds: [unit] }).success).toBe(false);
  expect(receiptSchema.safeParse({ ...valid, parkingSlotIds: [unit] }).success).toBe(false);
  expect(receiptSchema.safeParse({ ...valid, propertyId: unit, unitIds: [unit] }).success).toBe(
    true,
  );
});
