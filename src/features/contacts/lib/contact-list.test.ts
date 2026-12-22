import { describe, expect, it } from "vitest";
import { segmentName, shortDate, stageProgress, stageRows } from "./contact-list";

const open = (stage: string, position: number) => ({ stage, kind: "open", position });

it("lights Leads first, then one more segment per stage, all four when won", () => {
  expect(stageProgress(open("Leads", 1))).toMatchObject({ filled: 1, tone: "lead" });
  expect(stageProgress(open("Opportunity", 2))).toMatchObject({ filled: 2, tone: "opportunity" });
  expect(stageProgress(open("Reservation", 3))).toMatchObject({ filled: 3 });
  // A custom open stage further along never lights the Won segment.
  expect(stageProgress(open("Final review", 9))).toMatchObject({ filled: 3 });
  expect(stageProgress({ stage: "CTS Signed - Won", kind: "won", position: 4 })).toEqual({
    filled: 4,
    tone: "won",
    name: "CTS Signed",
    outcome: "Won",
  });
});

it("lights a lost or cancelled opportunity as far as it got, and names the outcome", () => {
  expect(stageProgress({ stage: "Closed - Lost", kind: "lost", position: 5, reached: 2 })).toEqual({
    filled: 2,
    tone: "closed",
    name: "Closed",
    outcome: "Lost",
  });
  // With no history, it was lost as a lead.
  expect(stageProgress({ stage: "Closed - Lost", kind: "lost", position: 5 })).toMatchObject({
    filled: 1,
  });
  // Cancelled after winning lights all four.
  expect(
    stageProgress({ stage: "Cancelled", kind: "cancelled", position: 6, reached: 4 }),
  ).toMatchObject({ filled: 4, outcome: "Cancelled" });
});

it("writes the added date short, in Manila time", () => {
  expect(shortDate("2026-11-24T18:00:00Z")).toBe("25 Nov 26");
  expect(shortDate("not a date")).toBe("");
});

describe("stageRows", () => {
  const lost = (position: number, reached: number) => ({ kind: "lost", position, reached });
  const open = { kind: "open", position: 3, reached: 3 };

  it("keeps one closed deal on its own, and folds several into the furthest", () => {
    expect(stageRows([lost(9, 2)])).toEqual([{ opportunity: lost(9, 2), note: null }]);
    expect(stageRows([lost(9, 2), lost(9, 3)])).toEqual([
      { opportunity: lost(9, 3), note: "2 deals" },
    ]);
  });

  it("shows the live deal, noting the lost ones", () => {
    expect(stageRows([lost(9, 2), open])).toEqual([{ opportunity: open, note: "+1 lost" }]);
  });

  it("names where a deal stopped", () => {
    expect(segmentName(2)).toBe("opportunity");
    expect(segmentName(3)).toBe("reservation");
  });
});
