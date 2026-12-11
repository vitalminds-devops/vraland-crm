import { expect, it } from "vitest";
import {
  keptLineIds,
  lineTotals,
  miscRates,
  missingHouseImprovement,
  retermedLineIds,
  shareAmount,
  shareSchedule,
  withTypeRates,
} from "./bill-lines";

it("includes changes to parking VAT in the whole bill total", () => {
  const unit = { unitPrice: "10000000", vatRate: "0", miscellaneousFee: "100500" };
  const parking = { unitPrice: "1000000", vatRate: "0", miscellaneousFee: "0" };
  const total = (rate: string) =>
    lineTotals([unit, { ...parking, vatRate: rate }], "50000").reduce(
      (sum, line) => sum + line.total,
      0,
    ) / 100;
  expect(total("0")).toBe(11_050_500);
  expect(total("12")).toBe(11_170_500);
  expect(total("6")).toBe(11_110_500);
  expect(total("")).toBe(11_050_500);
});

it("totals each line, sharing the discount by price so the lines add up to the bill", () => {
  const lines = lineTotals(
    [
      { unitPrice: "3000000", vatRate: "1", miscellaneousFee: "70000" },
      { unitPrice: "1000000", vatRate: "0", miscellaneousFee: "0" },
      { unitPrice: "0", vatRate: "0", miscellaneousFee: "500" },
    ],
    "100000.01",
  );
  expect(lines.map((line) => line.discount)).toEqual([7_500_001, 2_500_000, 0]);
  expect(lines[0]).toMatchObject({ vat: 3_000_000, misc: 7_000_000, total: 302_499_999 });
  const bill = 400_000_000 - 10_000_001 + 3_000_000 + 7_050_000;
  expect(lines.reduce((sum, line) => sum + line.total, 0)).toBe(bill);
});

it("shares an amount and a schedule by a line's part, the last payment taking the rounding", () => {
  expect(shareAmount("90000", 1, 3)).toBe("30000.00");
  expect(shareAmount(null, 1, 3)).toBeNull();
  const rows = [
    { label: "Reservation", dueOn: "2026-12-04", amount: "100.00" },
    { label: "Month 1", dueOn: "2027-01-04", amount: "100.00" },
  ];
  expect(shareSchedule(rows, 6667, 20000).map((row) => row.amount)).toEqual(["33.34", "33.33"]);
});

it("keeps a line's id while it bills the same unit, slot or label", () => {
  const line = (unitId: string | null, parkingSlotId: string | null, unitLabel = "x") => ({
    unitId,
    parkingSlotId,
    unitLabel,
  });
  const saved = [
    { id: "a", ...line("u1", null) },
    { id: "b", ...line(null, "p1") },
    { id: "c", ...line(null, null, "Storage") },
  ];
  expect(
    keptLineIds(saved, [
      line(null, "p1"),
      line("u2", null),
      line("u1", null),
      line(null, null, "Storage"),
    ]),
  ).toEqual(["b", null, "a", "c"]);
});

it("finds the kept lines whose figures changed, so their schedules are made again", () => {
  const line = {
    unitPrice: "1000000.00",
    vatRate: "0",
    miscellaneousFee: "0",
    reservationFee: null,
    monthlyAmortization: "20000.00",
  };
  const before = [
    { id: "a", ...line },
    { id: "b", ...line },
    { id: "c", ...line },
  ];
  const after = [
    { id: "a", ...line }, // unchanged
    { id: "b", ...line, monthlyAmortization: "25000" }, // new monthly
    { id: "c", ...line, unitPrice: 1200000 }, // new price
    { id: null, ...line }, // new line: nothing saved yet
  ];
  expect(retermedLineIds(before, "0", after, "0")).toEqual(["b", "c"]);
  // A new discount shares out differently, so every line comes to something else.
  expect(retermedLineIds(before, "0", before, "30000")).toEqual(["a", "b", "c"]);
});

it("keeps a unit's line and its House improvement line apart when saving", () => {
  const saved = [
    { id: "own", unitId: "u1", parkingSlotId: null, unitLabel: "Unit 1A" },
    {
      id: "hi",
      unitId: "u1",
      parkingSlotId: null,
      unitLabel: "House improvement",
      houseImprovement: true,
    },
  ];
  const next = [
    { unitId: "u1", parkingSlotId: null, unitLabel: "House improvement", houseImprovement: true },
    { unitId: "u1", parkingSlotId: null, unitLabel: "Unit 1A", houseImprovement: false },
  ];
  expect(keptLineIds(saved, next)).toEqual(["hi", "own"]);
});

it("shows each line's own MCC rate, not the total over the whole bill", () => {
  const unit = { unitPrice: "1800000", miscellaneousFee: "126000" };
  const improvement = { unitPrice: "500000", miscellaneousFee: "35000" };
  const parking = { unitPrice: "350000", miscellaneousFee: "0" };
  // 161,000 over 2,650,000 would read 6.08%; each line is 7%.
  expect(miscRates([unit, improvement, parking])).toBe("7%");
  expect(miscRates([unit, { unitPrice: "1000000", miscellaneousFee: "50000" }])).toBe("7%, 5%");
  expect(miscRates([parking])).toBe("");
});

it("finds the House improvement lines an older bill is missing, at the unit's MCC rate", () => {
  const lines = [
    {
      unitId: "u1",
      unitLabel: "Unit 516 · Tower 1",
      unitPrice: "1800000",
      miscellaneousFee: "126000",
    },
    { unitId: "u2", unitLabel: "Unit 517 · Tower 1", unitPrice: "1800000", miscellaneousFee: "0" },
    { unitId: "u3", unitLabel: "Unit 518 · Tower 1", unitPrice: "1800000", miscellaneousFee: "0" },
    {
      unitId: "u3",
      unitLabel: "House improvement · Unit 518",
      unitPrice: "500000",
      miscellaneousFee: "0",
      houseImprovement: true,
    },
    { unitId: null, unitLabel: "Parking P30", unitPrice: "350000", miscellaneousFee: "0" },
  ];
  const type = { price: "500000", reservationFee: "5000", monthlyAmortization: "9166.67" };
  // u2's type has none; u3 already has its line.
  const missing = missingHouseImprovement(lines, { u1: type, u3: type });
  expect(missing).toEqual([
    {
      unitId: "u1",
      houseImprovement: true,
      unitLabel: "House improvement · Unit 516 · Tower 1",
      unitPrice: "500000.00",
      miscellaneousFee: "35000.00",
      vatRate: "0",
      reservationFee: "5000",
      monthlyAmortization: "9166.67",
    },
  ]);
});

it("starts a new line with its unit type's miscellaneous fee (in pesos) and VAT", () => {
  const line = { unitPrice: "1800000", miscellaneousFee: "" };
  expect(withTypeRates(line, { vatRate: "12.00", miscellaneousFee: "126000" })).toEqual({
    unitPrice: "1800000",
    miscellaneousFee: "126000.00",
    vatRate: "12",
  });
  // Blank on the type: the line keeps its own.
  expect(withTypeRates(line, { vatRate: null, miscellaneousFee: null })).toEqual(line);
});
