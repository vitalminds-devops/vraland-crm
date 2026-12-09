import { expect, it } from "vitest";
import { paymentSchema } from "../schemas/billing.schema";
import { receiptPayment } from "./receipt-payment";

const receipt = {
  amount: "15000.00",
  paidOn: "2026-12-01",
  method: "bank_transfer",
  classification: "reservation",
  referenceNo: null,
  notes: "Paid at the site office",
  unitIds: ["unit-2"],
  fields: { bank: "BDO", branch: "Calapan" },
};
const lines = [
  { id: "line-1", unitId: "unit-1" },
  { id: "line-2", unitId: "unit-2" },
];
const billId = "00000000-0000-4000-8000-000000000001";

it("pays the line of the AR's unit, keeping the bank and branch in the notes", () => {
  expect(receiptPayment(receipt, billId, lines)).toMatchObject({
    billItemId: "line-2",
    amount: "15000.00",
    classification: "reservation",
    notes: "From AR · BDO · Calapan · Paid at the site office",
  });
});

it("falls back to the first line when none is the AR's unit", () => {
  expect(receiptPayment({ ...receipt, unitIds: [] }, billId, lines).billItemId).toBe("line-1");
});

it("is a payment Record payment would accept", () => {
  const line = "00000000-0000-4000-8000-000000000002";
  const parsed = paymentSchema.safeParse(
    receiptPayment(receipt, billId, [{ id: line, unitId: "unit-2" }]),
  );
  expect(parsed.success).toBe(true);
});

it("never pays the House improvement line, even when it comes first", () => {
  const withImprovement = [
    { id: "hi", unitId: "unit-2", houseImprovement: true },
    { id: "line-2", unitId: "unit-2" },
  ];
  expect(receiptPayment(receipt, billId, withImprovement).billItemId).toBe("line-2");
});
