import { expect, it } from "vitest";
import { sellerSales } from "./seller-sales";

const names = [
  { id: "a", firstName: "ANA", lastName: "CRUZ" },
  { id: "b", firstName: "BEN", lastName: "TAN" },
];

it("puts the people with the most sales first, then the most collected", () => {
  expect(
    sellerSales(
      [
        { userId: "a", sales: 1, collected: "90000" },
        { userId: "b", sales: 3, collected: "45000" },
        { userId: null, sales: 1, collected: "100000" },
      ],
      names,
    ).map((row) => [row.name, row.sales, row.collected]),
  ).toEqual([
    ["BEN TAN", 3, 45000],
    ["No agent", 1, 100000],
    ["ANA CRUZ", 1, 90000],
  ]);
});

it("groups everyone past the first eleven as Others", () => {
  const rows = Array.from({ length: 15 }, (_, index) => ({
    userId: `u${index}`,
    sales: 15 - index,
    collected: "1000",
  }));
  const result = sellerSales(rows, []);
  expect(result).toHaveLength(12);
  expect(result.at(-1)).toMatchObject({
    name: "Others (4)",
    sales: 4 + 3 + 2 + 1,
    collected: 4000,
  });
});
