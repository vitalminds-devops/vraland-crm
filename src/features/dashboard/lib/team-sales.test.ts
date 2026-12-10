import { expect, it } from "vitest";
import { roleSales } from "./team-sales";

const people = [
  { id: "b1", roles: "Broker" },
  { id: "b2", roles: "Broker" },
  { id: "n1", roles: "Network Partner IH" },
];

it("adds up sales and amount collected by role, most collected first", () => {
  expect(
    roleSales(
      [
        { userId: "b1", sales: 2 },
        { userId: "b2", sales: 1 },
        { userId: "n1", sales: 1 },
      ],
      [
        { userId: "n1", collected: "50000.00" },
        { userId: "b1", collected: "30000.50" },
        { userId: "b2", collected: "10000.00" },
        { userId: null, collected: "1000.00" },
      ],
      people,
    ),
  ).toEqual([
    { role: "Network Partner IH", people: 1, sales: 1, collected: 50000 },
    { role: "Broker", people: 2, sales: 3, collected: 40000.5 },
    { role: "No team lead", people: 0, sales: 0, collected: 1000 },
  ]);
});

it("lists a role with sales but nothing collected yet", () => {
  expect(roleSales([{ userId: "b1", sales: 3 }], [], people)).toMatchObject([
    { role: "Broker", sales: 3, collected: 0 },
  ]);
});
