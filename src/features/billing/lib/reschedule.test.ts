import { expect, it } from "vitest";
import { reschedule } from "./reschedule";

// 60 months set by staff: reservation on Jan 10, months from Feb 15.
const saved = [
  { label: "Reservation", dueOn: "2026-01-10", amount: "15000.00" },
  ...Array.from({ length: 60 }, (_, index) => ({
    label: `Month ${index + 1}`,
    dueOn: `20${26 + Math.floor((index + 1) / 12)}-${String(((index + 1) % 12) + 1).padStart(2, "0")}-15`,
    amount: "10000.00",
  })),
  { label: "Balance", dueOn: "2031-02-15", amount: "500000.00" },
];

it("keeps the months and dates staff set when the line's figures change", () => {
  const rows = reschedule(
    saved,
    { total: 120_000_000, misc: 0, reservationFee: "20000", monthlyAmortization: "12000" },
    0,
  );
  expect(rows.filter((row) => row.label.startsWith("Month"))).toHaveLength(60);
  expect(rows[0]).toEqual({ label: "Reservation", dueOn: "2026-01-10", amount: "20000.00" });
  expect(rows[1]).toMatchObject({ label: "Month 1", dueOn: "2026-02-15", amount: "12000.00" });
  // Still adds up to the new total.
  expect(rows.reduce((sum, row) => sum + Number(row.amount), 0)).toBeCloseTo(1_200_000, 2);
});

it("spreads the miscellaneous charges over the months, as Set months does", () => {
  const rows = reschedule(
    saved,
    { total: 120_600_000, misc: 600_000, reservationFee: "15000", monthlyAmortization: "10000" },
    0,
  );
  // 6,000 of MCC over 60 months: 100 each on top of the 10,000.
  expect(rows[1].amount).toBe("10100.00");
  expect(rows[0].amount).toBe("15000.00");
});

it("keeps 30 months set to pay the line off, whatever the bill's monthly amount", () => {
  // Set months: 15,000 reservation, then 30 months to the end, no Balance.
  const thirty = [
    { label: "Reservation", dueOn: "2026-01-10", amount: "15000.00" },
    ...Array.from({ length: 30 }, (_, index) => ({
      label: `Month ${index + 1}`,
      dueOn: `2026-${String((index % 12) + 1).padStart(2, "0")}-15`,
      amount: "10000.00",
    })),
  ];
  // The bill's own monthly (50,000) would pay it off in 6 months; the 30 months stay.
  const rows = reschedule(
    thirty,
    { total: 33_000_000, misc: 0, reservationFee: "15000", monthlyAmortization: "50000" },
    0,
  );
  expect(rows.filter((row) => row.label.startsWith("Month"))).toHaveLength(30);
  expect(rows.some((row) => row.label === "Balance")).toBe(false);
  expect(rows.reduce((sum, row) => sum + Number(row.amount), 0)).toBeCloseTo(330_000, 2);
});

it("keeps the MCC on the Balance when the line pays it there", () => {
  const onBalance = [
    { label: "Reservation", dueOn: "2026-01-10", amount: "15000.00" },
    { label: "Month 1", dueOn: "2026-02-15", amount: "10000.00" },
    { label: "Month 2", dueOn: "2026-03-15", amount: "10000.00" },
    { label: "Balance", dueOn: "2026-04-15", amount: "6000.00" },
  ];
  const rows = reschedule(
    onBalance,
    { total: 4_100_000, misc: 600_000, reservationFee: "15000", monthlyAmortization: "10000" },
    600_000,
    true,
  );
  expect(rows.at(-1)).toMatchObject({ label: "Balance", amount: "6000.00" });
  expect(rows.filter((row) => row.label.startsWith("Month")).map((row) => row.amount)).toEqual([
    "10000.00",
    "10000.00",
  ]);
});

it("spreads the VAT over the months on top of the price, as Set months does", () => {
  const saved = [
    { label: "Reservation", dueOn: "2026-12-04", amount: "20000.00" },
    { label: "Month 1", dueOn: "2027-01-04", amount: "40000.00" },
    { label: "Month 2", dueOn: "2027-02-04", amount: "40000.00" },
    { label: "Balance", dueOn: "2027-03-04", amount: "900000.00" },
  ];
  const rows = reschedule(
    saved,
    {
      total: 112_000_000,
      misc: 0,
      vat: 12_000_000,
      reservationFee: "20000",
      monthlyAmortization: "40000",
    },
    0,
  );
  expect(rows.map((row) => row.amount)).toEqual([
    "20000.00",
    "100000.00",
    "100000.00",
    "900000.00",
  ]);
});
