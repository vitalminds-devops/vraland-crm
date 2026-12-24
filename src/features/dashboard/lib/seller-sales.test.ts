import { expect, it } from "vitest";
import { sellerSales } from "./seller-sales";

const names = [
  { id: "a", firstName: "ANA", lastName: "CRUZ" },
  { id: "b", firstName: "BEN", lastName: "TAN" },
];

it("adds won and reserved, most sales first, then the most collected", () => {
  expect(
    sellerSales(
      [
        { userId: "a", won: 1, reserved: 0, expected: "3000000" },
        { userId: "b", won: 1, reserved: 2, expected: "9000000" },
        { userId: null, won: 0, reserved: 1, expected: "2000000" },
      ],
      [
        { userId: "a", collected: "90000" },
        { userId: "b", collected: "45000" },
        { userId: null, collected: "100000" },
        { userId: "c", collected: "5000" },
      ],
      names,
    ).map((row) => [row.name, row.won, row.reserved, row.sales, row.expected, row.collected]),
  ).toEqual([
    ["BEN TAN", 1, 2, 3, 9000000, 45000],
    ["No agent", 0, 1, 1, 2000000, 100000],
    ["ANA CRUZ", 1, 0, 1, 3000000, 90000],
    ["Former user", 0, 0, 0, 0, 5000],
  ]);
});

it("groups everyone past the first eleven as Others", () => {
  const saleRows = Array.from({ length: 15 }, (_, index) => ({
    userId: `u${index}`,
    won: 15 - index,
    reserved: 1,
    expected: "100",
  }));
  const result = sellerSales(saleRows, [], []);
  expect(result).toHaveLength(12);
  expect(result.at(-1)).toMatchObject({
    name: "Others (4)",
    won: 4 + 3 + 2 + 1,
    reserved: 4,
    sales: 14,
    expected: 400,
  });
});
