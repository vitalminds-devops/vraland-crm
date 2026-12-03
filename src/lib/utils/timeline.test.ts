import { expect, it } from "vitest";
import { durationLabel, timelineDay, timelineTime } from "./timeline";

const now = new Date("2026-12-03T02:00:00Z");

it("shows the Manila day, with the year only outside this year", () => {
  // 06:01 UTC is 14:01 in Manila.
  expect(timelineDay("2026-12-02T06:01:00Z", now)).toBe("2 Dec");
  expect(timelineTime("2026-12-02T06:01:00Z")).toBe("14:01");
  // 16:30 UTC on the 24th is already the 25th in Manila.
  expect(timelineDay("2026-11-24T16:30:00Z", now)).toBe("25 Nov");
  expect(timelineTime("2026-11-24T16:30:00Z")).toBe("00:30");
  expect(timelineDay("2025-03-01T02:00:00Z", now)).toBe("1 Mar 25");
});

it("says roughly how long something lasted", () => {
  expect(durationLabel(30_000)).toBe("under a minute");
  expect(durationLabel(60_000)).toBe("1 minute");
  expect(durationLabel(5 * 3_600_000)).toBe("5 hours");
  expect(durationLabel(86_400_000)).toBe("1 day");
  expect(durationLabel(4.5 * 86_400_000)).toBe("4 days");
});
