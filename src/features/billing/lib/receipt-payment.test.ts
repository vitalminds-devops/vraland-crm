import { expect, it } from "vitest";
import { paymentSchema } from "../schemas/billing.schema";
import { receiptPayments } from "./receipt-payment";

const receipt = {
  amount: "20000.00",
  paidOn: "2026-12-01",
  method: "bank_transfer",
  classification: "reservation",
  referenceNo: null,
  notes: "Paid at the site office",
  unitIds: ["unit-1"],
  parkingSlotIds: ["slot-1"],
  fields: { bank: "BDO", branch: "Calapan" },
};
const billId = "00000000-0000-4000-8000-000000000001";
const lines = [
  { id: "unit-line", unitId: "unit-1", unitPrice: "1800000", reservationFee: "15000" },
  {
    id: "hi-line",
    unitId: "unit-1",
    houseImprovement: true,
    unitPrice: "500000",
    reservationFee: "5000",
  },
  {
    id: "slot-line",
    unitId: null,
    parkingSlotId: "slot-1",
    unitPrice: "350000",
    reservationFee: "5000",
  },
  { id: "other", unitId: "unit-2", unitPrice: "1800000", reservationFee: "15000" },
];

it("shares an AR across the unit and parking it paid for, by each line's fee", () => {
  expect(receiptPayments(receipt, billId, lines)).toMatchObject([
    {
      billItemId: "unit-line",
      amount: "15000.00",
      notes: "From AR · BDO · Calapan · Paid at the site office",
    },
    { billItemId: "slot-line", amount: "5000.00" },
  ]);
});

it("gives any rounding to the last share, so the shares add up to the AR", () => {
  const parts = receiptPayments({ ...receipt, amount: "10000.00" }, billId, lines);
  expect(parts.map((part) => part.amount)).toEqual(["7500.00", "2500.00"]);
  const odd = receiptPayments({ ...receipt, amount: "10000.01" }, billId, lines);
  expect(odd.reduce((sum, part) => sum + Number(part.amount), 0)).toBeCloseTo(10000.01, 2);
});

it("puts the AR on the lines with a fee when the parking has none", () => {
  const slotNoFee = lines.map((line) =>
    line.id === "slot-line" ? { ...line, reservationFee: null } : line,
  );
  // The unit's 15,000 fee paid whole, as Record payment requires.
  expect(
    receiptPayments({ ...receipt, amount: "15000.00" }, billId, slotNoFee).map((part) => [
      part.billItemId,
      part.amount,
    ]),
  ).toEqual([["unit-line", "15000.00"]]);
});

it("shares by price when no line has a fee of its own", () => {
  const noFees = lines.map((line) => ({ ...line, reservationFee: null }));
  // 1,800,000 : 350,000 of 21,500.
  expect(
    receiptPayments({ ...receipt, amount: "21500.00" }, billId, noFees).map((part) => part.amount),
  ).toEqual(["18000.00", "3500.00"]);
});

it("goes whole on the first line when none of its lines are on the bill", () => {
  expect(
    receiptPayments({ ...receipt, unitIds: [], parkingSlotIds: [] }, billId, lines),
  ).toMatchObject([{ billItemId: "unit-line", amount: "20000.00" }]);
});

it("pays the House improvement's own fee when the AR covers it", () => {
  // 15,000 unit + 5,000 parking + 5,000 House improvement.
  expect(
    receiptPayments({ ...receipt, amount: "25000.00" }, billId, lines).map((part) => [
      part.billItemId,
      part.amount,
    ]),
  ).toEqual([
    ["unit-line", "15000.00"],
    ["slot-line", "5000.00"],
    ["hi-line", "5000.00"],
  ]);
});

it("leaves the House improvement unpaid when the AR covers only the units and parking", () => {
  const first = [lines[1], ...lines];
  expect(receiptPayments(receipt, billId, first).map((part) => part.billItemId)).toEqual([
    "unit-line",
    "slot-line",
  ]);
});

it("makes payments Record payment would accept", () => {
  const ids = lines.map((line, index) => ({
    ...line,
    id: `00000000-0000-4000-8000-00000000000${index + 2}`,
  }));
  for (const part of receiptPayments(receipt, billId, ids))
    expect(paymentSchema.safeParse(part).success).toBe(true);
});
