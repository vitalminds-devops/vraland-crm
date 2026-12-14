import { expect, it } from "vitest";
import { leadDaysLeft, leadExpiresOn } from "./lead-expiry";

const now = new Date("2026-12-03T02:00:00Z");

it("counts down the days a lead has left in Leads", () => {
  expect(leadDaysLeft(now, now)).toBe(30);
  expect(leadDaysLeft("2026-11-20T02:00:00Z", now)).toBe(17);
  // Later the same Manila day expires on the same date, so the same count.
  expect(leadDaysLeft("2026-11-20T03:00:00Z", now)).toBe(17);
  expect(leadDaysLeft("2026-10-01T00:00:00Z", now)).toBe(0);
});

it("dates a lead's expiry in Manila time", () => {
  // 18:00 UTC on 4 Nov is already 5 Nov in Manila; 30 days on is 5 Dec.
  expect(leadExpiresOn("2026-11-04T18:00:00Z")).toBe("2026-12-05");
});

it("agrees with the expiry date shown beside it", () => {
  // Entered at 23:00 Manila on 1 Dec: expires 31 Dec.
  const entered = "2026-12-01T15:00:00Z";
  expect(leadExpiresOn(entered)).toBe("2026-12-31");
  // 08:00 Manila on 2 Dec: 29 days to go, not 30.
  expect(leadDaysLeft(entered, new Date("2026-12-02T00:00:00Z"))).toBe(29);
  // 08:00 Manila on 31 Dec: it expires today.
  expect(leadDaysLeft(entered, new Date("2026-12-31T00:00:00Z"))).toBe(0);
});
