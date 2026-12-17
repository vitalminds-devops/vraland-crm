import { expect, it } from "vitest";

import {
  computationSheet,
  monthlyAmortization,
  monthlyDue,
  spreadMisc,
  withoutMisc,
} from "./computation-sheet";

it("builds the sales team's sheet: price, discount, charges and the schedule", () => {
  // Their sample: 4,800,000 less 15%, 7% charges, a 180,000 reservation and six months.
  const months = Array.from({ length: 6 }, (_, index) => ({
    label: `Month ${index + 1}`,
    dueOn: `2027-0${index + 1}-04`,
    amount: "697600",
  }));
  const sheet = computationSheet({
    lines: [{ unitPrice: "4800000", miscellaneousFee: "285600", vatRate: "0" }],
    reservationDiscount: "720000",
    schedule: [{ label: "Reservation", dueOn: "2026-12-04", amount: "180000" }, ...months],
  });
  expect(sheet).toMatchObject({
    selling: 480_000_000,
    discount: 72_000_000,
    discountPercent: 15,
    net: 408_000_000,
    vat: 0,
    misc: 28_560_000,
    miscPercent: 5.95,
    total: 436_560_000,
  });
  expect(sheet.rows[0]).toMatchObject({ price: 18_000_000, misc: 0, total: 18_000_000 });
  expect(sheet.rows[1]).toMatchObject({ price: 65_000_000, misc: 4_760_000, total: 69_760_000 });
  // The charges spread over the months add up to the whole.
  expect(sheet.rows.reduce((sum, row) => sum + row.misc, 0)).toBe(28_560_000);
});

it("shows the MCC rate of the unit price, before the discount", () => {
  const sheet = computationSheet({
    lines: [{ unitPrice: "2300000", miscellaneousFee: "161000", vatRate: "0" }],
    reservationDiscount: "16262.63",
    schedule: [],
  });
  expect(sheet.miscPercent).toBe(7);
});

it("leaves the percentages out when there is nothing to take them of", () => {
  const sheet = computationSheet({ lines: [], reservationDiscount: null, schedule: [] });
  expect(sheet).toMatchObject({ discountPercent: null, miscPercent: null, total: 0, rows: [] });
});

it("spreads charges over the payments after the reservation, the last taking the rounding", () => {
  const rows = [
    { label: "Reservation" },
    { label: "Month 1" },
    { label: "Month 2" },
    { label: "Month 3" },
  ];
  expect(spreadMisc(rows, 1000)).toEqual([0, 333, 333, 334]);
  expect(spreadMisc([{ label: "Reservation" }], 1000)).toEqual([0]);
});

it("pays the charges off within the monthly term, leaving the Balance without any", () => {
  const rows = [{ label: "Reservation" }, { label: "Month 1" }, { label: "Month 2" }];
  expect(spreadMisc([...rows, { label: "Balance" }], 1000)).toEqual([0, 500, 500, 0]);
  expect(spreadMisc([{ label: "Reservation" }, { label: "Balance" }], 1000)).toEqual([0, 1000]);
});

it("takes each row's MCC share out of its amount, leaving the reservation whole", () => {
  const rows = [
    { label: "Reservation", amount: "15000.00" },
    { label: "Month 1", amount: "12445.00" },
    { label: "Balance", amount: "100000.00" },
  ];
  expect(withoutMisc(rows, 144500).map((row) => row.amount)).toEqual([
    "15000.00",
    "11000.00",
    "100000.00",
  ]);
});

it("puts all the MCC on the Balance when the line pays it there", () => {
  const rows = [
    { label: "Reservation" },
    { label: "Month 1" },
    { label: "Month 2" },
    { label: "Balance" },
  ];
  expect(spreadMisc(rows, 10_000, true)).toEqual([0, 0, 0, 10_000]);
  // Spread over the months otherwise, as before.
  expect(spreadMisc(rows, 10_000)).toEqual([0, 5_000, 5_000, 0]);
  // With no Balance to carry it, the months carry it.
  expect(spreadMisc(rows.slice(0, 3), 10_000, true)).toEqual([0, 5_000, 5_000]);
});

it("estimates bank and Pag-IBIG amortizations on the balance, as the sales team's sheet does", () => {
  // ₱1,955,000 balance over 15 years.
  expect(monthlyAmortization(195_500_000, 15, 6.5)).toBe(1_703_015);
  expect(monthlyAmortization(195_500_000, 15, 4.5)).toBe(1_495_562);
  expect(monthlyAmortization(0, 15, 6.5)).toBe(0);
});

it("splits the VAT-inclusive price 15/85 as the sales team's sheet does, MCC on the months", () => {
  // 4,800,000 plus 12% VAT = 5,376,000: a 15,000 reservation and 12 × 65,950 make the 15%.
  const months = Array.from({ length: 12 }, (_, index) => ({
    label: `Month ${index + 1}`,
    dueOn: `2027-${String(index + 1).padStart(2, "0")}-04`,
    amount: "93950",
  }));
  const sheet = computationSheet({
    lines: [{ unitPrice: "4800000", miscellaneousFee: "336000", vatRate: "12" }],
    reservationDiscount: "0",
    schedule: [
      { label: "Reservation", dueOn: "2026-12-04", amount: "15000" },
      ...months,
      { label: "Balance", dueOn: "2028-01-04", amount: "4569600" },
    ],
  });
  expect(sheet.netWithVat).toBe(537_600_000);
  expect(sheet.total).toBe(571_200_000);
  expect(sheet.rows[1]).toMatchObject({ price: 6_595_000, misc: 2_800_000 });
  expect(sheet.rows.at(-1)).toMatchObject({ price: 456_960_000, misc: 0 });
  const downpayment = sheet.rows.slice(0, -1).reduce((sum, row) => sum + row.price, 0);
  expect(downpayment / sheet.netWithVat).toBe(0.15);
});

it("asks the monthly amount with its MCC share when the MCC is paid monthly", () => {
  const schedule = [
    { label: "Reservation", amount: "20000.00" },
    { label: "Month 1", amount: "10500.00" },
    { label: "Month 2", amount: "10500.00" },
    { label: "Balance", amount: "500000.00" },
  ];
  const line = {
    schedule,
    saved: false,
    misc: "3000",
    miscOnBalance: false,
    monthlyAmortization: "10500",
  };
  // Suggested: the bare 10,500 plus half of the 3,000 MCC.
  expect(monthlyDue(line)).toBe(1_200_000);
  expect(monthlyDue({ ...line, miscOnBalance: true })).toBe(1_050_000);
  // Saved: the month already holds its MCC.
  expect(monthlyDue({ ...line, saved: true })).toBe(1_050_000);
  expect(monthlyDue({ ...line, schedule: schedule.slice(0, 1) })).toBe(1_050_000);
});
