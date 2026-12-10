import { expect, it } from "vitest";
import { dealStatusLabel, dealTitleFor, dealTypeLabel } from "./deal-label";

it("names statuses and types the way the app shows them, keeping unknown values", () => {
  expect(["open", "won", "lost", "cancelled"].map(dealStatusLabel)).toEqual([
    "Open",
    "Won",
    "Lost",
    "Cancelled",
  ]);
  expect(["sale", "rent", "lease"].map(dealTypeLabel)).toEqual(["Sale", "Rent", "Lease"]);
  expect(dealStatusLabel("archived")).toBe("archived");
});

it("puts the contact's name in capitals in a new opportunity's title", () => {
  expect(dealTitleFor("Cruz, Daniel", "Fairfield Heights")).toBe(
    "CRUZ, DANIEL — Fairfield Heights",
  );
});
