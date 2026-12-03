import { expect, it } from "vitest";
import { leadDaysLeft, leadExpiresOn } from "./lead-expiry";

const now = new Date("2026-12-03T02:00:00Z");

it("counts down the days a lead has left in Leads", () => {
  expect(leadDaysLeft(now, now)).toBe(30);
  expect(leadDaysLeft("2026-11-20T02:00:00Z", now)).toBe(17);
  // Part of a day doesn't count yet.
  expect(leadDaysLeft("2026-11-20T03:00:00Z", now)).toBe(18);
  expect(leadDaysLeft("2026-10-01T00:00:00Z", now)).toBe(0);
});

it("dates a lead's expiry in Manila time", () => {
  // 18:00 UTC on 4 Nov is already 5 Nov in Manila; 30 days on is 5 Dec.
  expect(leadExpiresOn("2026-11-04T18:00:00Z")).toBe("2026-12-05");
});
