import { expect, it } from "vitest";
import { receiptFields, receiptNumber, redated } from "./receipt";

const input = {
  today: "2026-12-07",
  buyerName: "DELA CRUZ, JUAN",
  amount: "15000",
  method: "bank_transfer" as const,
  bank: "Bank",
  branch: "Branch",
  referenceNo: "REF-1",
  paidOn: "2026-12-07",
  classification: "reservation" as const,
  development: { name: "Fairfield Heights", city: "Calapan City", province: "Oriental Mindoro" },
  tower: "Tower 1",
  units: [{ type: "2BR", code: "412", floor: "4th" }],
  parking: ["B10"],
  receivedBy: "Staff Member",
  receivedDesignation: "Accounting",
};

it("fills the AR the way the sample reads", () => {
  expect(receiptFields(input)).toMatchObject({
    date: "December 7, 2026",
    amount: "15,000.00",
    amount_words: "Fifteen Thousand",
    transfer_mark: "★",
    cash_mark: "",
    check_mark: "",
    bank_details: "yes",
    payment_for: "RESERVATION FEE",
    location: "Calapan City, Oriental Mindoro",
    units: "2BR – 412",
    floor: "4th",
    parking: "B10",
  });
});

it("leaves what's missing empty and writes centavos as a fraction", () => {
  const fields = receiptFields({
    ...input,
    amount: "15000.5",
    method: "cash",
    development: null,
    tower: null,
    units: [{ type: null, code: "412", floor: null }],
    parking: [],
  });
  expect(fields).toMatchObject({
    amount_words: "Fifteen Thousand and 50/100",
    cash_mark: "★",
    transfer_mark: "",
    development: "",
    location: "",
    tower: "",
    floor: "",
    units: "412",
    parking: "",
  });
});

it("ticks the transfer box for online payments and no box for financing", () => {
  expect(receiptFields({ ...input, method: "online" }).transfer_mark).toBe("★");
  const financed = receiptFields({ ...input, method: "pag_ibig" });
  expect([financed.transfer_mark, financed.cash_mark, financed.check_mark]).toEqual(["", "", ""]);
});

it("prints the bank lines only for a bank transfer", () => {
  expect(receiptFields(input).bank_details).toBe("yes");
  for (const method of ["cash", "check", "online"] as const)
    expect(receiptFields({ ...input, method }).bank_details).toBe("");
});

it("numbers an AR as AR-0024", () => {
  expect(receiptNumber(24)).toBe("AR-0024");
  expect(receiptNumber(12345)).toBe("AR-12345");
});

it("says what any payment is for, and a House improvement line's", () => {
  const base = {
    today: "2026-12-10",
    buyerName: "Santos, Maria",
    amount: "16366.67",
    method: "cash" as const,
    bank: "",
    branch: "",
    referenceNo: "",
    paidOn: "2026-12-10",
    development: null,
    tower: null,
    units: [],
    parking: [],
    receivedBy: "Ana Cruz",
    receivedDesignation: "Billing",
  };
  expect(receiptFields({ ...base, classification: "monthly" }).payment_for).toBe(
    "MONTHLY AMORTIZATION",
  );
  expect(
    receiptFields({ ...base, classification: "reservation", houseImprovement: true }).payment_for,
  ).toBe("RESERVATION FEE – HOUSE IMPROVEMENT");
});

it("redates an AR's and LOI's dates, leaving an empty one empty", () => {
  const on = "December 21, 2026";
  const ar = redated({ date: "x", received_date: "x", payment_date: "y", bank: "b" }, "2026-12-21");
  expect(ar).toEqual({ date: on, received_date: on, payment_date: on, bank: "b" });
  expect(redated({ date: "x", check_date: "" }, "2026-12-21")).toEqual({
    date: on,
    check_date: "",
  });
  expect(redated({ date: "x" }, null)).toEqual({ date: "x" });
});
