import { expect, it } from "vitest";

import {
  computationSheet,
  monthlyAmortization,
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

it("spreads the VAT over the monthly downpayment, leaving the reservation and Balance at price", () => {
  // 1,000,000 at 12% VAT: 120,000 over two months; the MCC is paid with the Balance.
  const sheet = computationSheet({
    lines: [{ unitPrice: "1000000", miscellaneousFee: "70000", vatRate: "12" }],
    reservationDiscount: "0",
    miscOnBalance: true,
    schedule: [
      { label: "Reservation", dueOn: "2026-12-04", amount: "20000" },
      { label: "Month 1", dueOn: "2027-01-04", amount: "100000" },
      { label: "Month 2", dueOn: "2027-02-04", amount: "100000" },
      { label: "Balance", dueOn: "2027-03-04", amount: "970000" },
    ],
  });
  expect(sheet.rows.map(({ price, vat, misc }) => [price, vat, misc])).toEqual([
    [2_000_000, 0, 0],
    [4_000_000, 6_000_000, 0],
    [4_000_000, 6_000_000, 0],
    [90_000_000, 0, 7_000_000],
  ]);
  // The price parts add up to the net price, so the percentages add up to 100.
  expect(sheet.rows.reduce((sum, row) => sum + row.price, 0)).toBe(sheet.net);
  expect(
    withoutMisc(
      [
        { label: "Month 1", amount: "100000" },
        { label: "Balance", amount: "970000" },
      ],
      7_000_000,
      true,
      6_000_000,
    ).map((row) => row.amount),
  ).toEqual(["40000.00", "900000.00"]);
});
