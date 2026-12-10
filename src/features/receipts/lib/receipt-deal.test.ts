import { expect, it } from "vitest";
import { receiptDeal, takesReceipt } from "./receipt-deal";

const at = (day: number) => new Date(`2026-12-${String(day).padStart(2, "0")}T00:00:00Z`);

it("puts the AR on the contact's open opportunity before a lead, never a lost one", () => {
  expect(
    receiptDeal([
      { id: "lost", slug: "closed-lost", updatedAt: at(9) },
      { id: "lead", slug: "leads", updatedAt: at(8) },
      { id: "opp", slug: "opportunity", updatedAt: at(1) },
    ]),
  ).toBe("opp");
});

it("takes the newest of two leads", () => {
  expect(
    receiptDeal([
      { id: "old", slug: "leads", updatedAt: at(1) },
      { id: "new", slug: "leads", updatedAt: at(5) },
    ]),
  ).toBe("new");
});

it("opens a new lead when every deal is lost, won or further along", () => {
  expect(
    receiptDeal([
      { id: "lost", slug: "closed-lost", updatedAt: at(9) },
      { id: "reserved", slug: "reservation", updatedAt: at(9) },
    ]),
  ).toBeNull();
  expect(receiptDeal([])).toBeNull();
});

it("lets only an open Opportunity or Lead take an AR", () => {
  expect(["opportunity", "leads"].every(takesReceipt)).toBe(true);
  expect(["lost", "cancelled", "won", "reservation"].some(takesReceipt)).toBe(false);
});
