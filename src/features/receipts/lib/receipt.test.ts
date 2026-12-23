import { describe, expect, it } from "vitest";
import {
  paymentReceiptHref,
  mergeReceiptInputs,
  receiptFields,
  withMonth,
  receiptLineIds,
  receiptNumber,
  receiptSchedule,
  redated,
} from "./receipt";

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
    payment_for: "RESERVATION FEE – DECEMBER 2026",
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

it("names the month paid by default, or the month the payment is for with month=due", () => {
  const fields = receiptFields({
    today: "2027-03-21", // the schedule row it pays: Month 3
    buyerName: "Santos, Maria",
    amount: "1000.00",
    method: "cash",
    bank: "",
    branch: "",
    referenceNo: "",
    paidOn: "2027-02-25", // paid early
    classification: "monthly",
    development: null,
    tower: null,
    units: [],
    parking: [],
    receivedBy: "Ana Cruz",
    receivedDesignation: "Billing",
  });
  expect(withMonth(fields, null).payment_for).toBe("MONTHLY AMORTIZATION – FEBRUARY 2027");
  expect(withMonth(fields, "paid").payment_for).toBe("MONTHLY AMORTIZATION – FEBRUARY 2027");
  expect(withMonth(fields, "due").payment_for).toBe("MONTHLY AMORTIZATION – MARCH 2027");
});

it("says what any payment is for and the month paid, and a House improvement line's", () => {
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
    "MONTHLY AMORTIZATION – DECEMBER 2026",
  );
  expect(
    receiptFields({ ...base, classification: "reservation", paidOn: "2027-01-31" }).payment_for,
  ).toBe("RESERVATION FEE – JANUARY 2027");
  expect(
    receiptFields({ ...base, classification: "reservation", houseImprovement: true }).payment_for,
  ).toBe("RESERVATION FEE – HOUSE IMPROVEMENT – DECEMBER 2026");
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

it("merges payments made together into one AR", () => {
  const parking = {
    ...input,
    amount: "10000.05",
    referenceNo: "REF-2",
    units: [],
    parking: ["B11"],
  };
  const merged = mergeReceiptInputs([
    input,
    parking,
    { ...parking, referenceNo: "REF-2", bank: "Other Bank" },
  ]);
  expect(merged).toMatchObject({
    amount: "35000.10",
    referenceNo: "REF-1, REF-2",
    bank: "Bank, Other Bank",
    branch: "Branch",
    method: "bank_transfer",
    houseImprovement: false,
    tower: "Tower 1",
    units: [{ type: "2BR", code: "412", floor: "4th" }],
    parking: ["B10", "B11"],
  });
  expect(receiptFields(merged).amount).toBe("35,000.10");
});

it("says House improvement on a merged AR only when every payment is one", () => {
  const improvement = { ...input, houseImprovement: true };
  expect(mergeReceiptInputs([improvement, input]).houseImprovement).toBe(false);
  expect(mergeReceiptInputs([improvement, improvement]).houseImprovement).toBe(true);
});

it("keeps one unit once when a unit and its House improvement merge", () => {
  const improvement = { ...input, houseImprovement: true, parking: [] };
  expect(mergeReceiptInputs([input, improvement]).units).toHaveLength(1);
});

it("opens a payment's AR at that payment alone", () => {
  expect(paymentReceiptHref("p1")).toBe("/paperwork/receipts/p1?from=payment");
  expect(paymentReceiptHref("p1", "loi")).toBe("/paperwork/receipts/p1?from=payment&doc=loi");
});

it("keeps only well-formed line ids", () => {
  const id = "7f4a3c1e-2b6d-4e8f-9a0b-1c2d3e4f5a6b";
  expect(receiptLineIds([id, "1; drop"])).toEqual([id]);
  expect(receiptLineIds(id)).toEqual([id]);
  expect(receiptLineIds(undefined)).toEqual([]);
});

it("names the parking slot on the Unit/s line when a payment is for parking alone", () => {
  expect(receiptFields({ ...input, units: [], parking: ["L1-05"] })).toMatchObject({
    units: "Parking L1-05",
    parking: "L1-05",
  });
  expect(receiptFields({ ...input, units: [], parking: [] }).units).toBe("");
});

describe("receiptSchedule", () => {
  const rows = [
    { label: "Reservation", dueOn: "2026-12-01", amount: "20000.00" },
    { label: "Month 1", dueOn: "2027-01-01", amount: "10000.00" },
    { label: "Month 2", dueOn: "2027-02-01", amount: "10000.00" },
  ];

  it("splits each payment into price and miscellaneous parts, as the computation sheet does", () => {
    const table = receiptSchedule({ rows, misc: "1000.00", miscOnBalance: false });
    expect(table.schedule.map((row) => [row.amount, row.misc, row.total])).toEqual([
      ["20,000.00", "-", "20,000.00"],
      ["9,500.00", "500.00", "10,000.00"],
      ["9,500.00", "500.00", "10,000.00"],
    ]);
    expect(table.schedule[1].due).toBe("01-Jan-27");
    expect([table.schedule_total, table.schedule_misc_total, table.schedule_grand_total]).toEqual([
      "39,000.00",
      "1,000.00",
      "40,000.00",
    ]);
  });

  it("numbers and names rows as the computation sheet does", () => {
    const table = receiptSchedule({ rows, misc: "1000.00", miscOnBalance: false });
    expect(table.schedule.map((row) => [row.no, row.label, row.due])).toEqual([
      ["0", "Reservation Deposit", "01-Dec-26"],
      ["1", "Monthly Downpayment + MCC", "01-Jan-27"],
      ["2", "Monthly Downpayment + MCC", "01-Feb-27"],
    ]);
    expect(table.schedule_months).toBe("2");
  });

  it("marks the rows paid through this payment, the earliest first", () => {
    const paid = (amount: string) =>
      receiptSchedule({ rows, misc: "1000.00", miscOnBalance: false, paid: amount }).schedule.map(
        (row) => row.status,
      );
    expect(paid("0")).toEqual(["UNPAID", "UNPAID", "UNPAID"]);
    expect(paid("20000.00")).toEqual(["PAID", "UNPAID", "UNPAID"]);
    // Part of a payment isn't paid yet.
    expect(paid("25000.00")).toEqual(["PAID", "UNPAID", "UNPAID"]);
    expect(paid("40000.00")).toEqual(["PAID", "PAID", "PAID"]);
  });

  it("totals the remaining balance, a part-paid row's payment going to its price first", () => {
    // Rows: 20,000 reservation, then 9,500 + 500 MCC twice.
    const table = receiptSchedule({
      rows,
      misc: "1000.00",
      miscOnBalance: false,
      paid: "25000.00",
    });
    expect([table.schedule_total, table.schedule_misc_total, table.schedule_grand_total]).toEqual([
      "14,000.00",
      "1,000.00",
      "15,000.00",
    ]);
  });

  it("is empty without a saved schedule", () => {
    expect(receiptSchedule({ rows: [], misc: "0", miscOnBalance: false })).toEqual({
      schedule: [],
      schedule_months: "",
      schedule_total: "",
      schedule_misc_total: "",
      schedule_grand_total: "",
    });
  });
});
