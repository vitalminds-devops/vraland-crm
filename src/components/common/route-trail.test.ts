import { expect, it } from "vitest";
import { backFollowsHistory, noteVisit } from "./route-trail";

it("goes straight to the named page when another page was visited after it", () => {
  noteVisit("/billing");
  noteVisit("/deals/1");
  noteVisit("/billing/1");
  expect(backFollowsHistory("/billing/1", "/billing", "Back to billing")).toBe(false);
});

it("steps back through history when the named page is the one just left", () => {
  noteVisit("/billing");
  noteVisit("/billing/2");
  expect(backFollowsHistory("/billing/2", "/billing", "Back to billing")).toBe(true);
});

it("ignores the query when matching the named page", () => {
  noteVisit("/paperwork");
  noteVisit("/paperwork/receipts/1");
  expect(
    backFollowsHistory("/paperwork/receipts/1", "/paperwork?tab=ar", "Back to Paperwork"),
  ).toBe(true);
});

it("always follows history for a plain Back", () => {
  noteVisit("/contacts");
  noteVisit("/notifications");
  expect(backFollowsHistory("/notifications", "/dashboard", "Back")).toBe(true);
});
