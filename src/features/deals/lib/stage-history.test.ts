import { expect, it } from "vitest";
import { stageMove, timeInPreviousStage, type StageChangeRow } from "./stage-history";

const change = (over: Partial<StageChangeRow>): StageChangeRow => ({
  fromName: "Leads",
  fromPosition: 1,
  toName: "Opportunity",
  toPosition: 2,
  toIsWon: false,
  toIsLost: false,
  changedAt: "2026-12-01T02:21:00Z",
  ...over,
});

it("says which way a change went", () => {
  expect(stageMove(change({}))).toBe("forward");
  expect(stageMove(change({ fromPosition: 2, toPosition: 1, toName: "Leads" }))).toBe("back");
  expect(stageMove(change({ fromName: null, fromPosition: null }))).toBe("start");
  expect(stageMove(change({ toIsWon: true, toPosition: 4 }))).toBe("won");
  expect(stageMove(change({ toIsLost: true, toPosition: 5 }))).toBe("lost");
});

it("says how long each change's previous stage lasted, newest first", () => {
  expect(
    timeInPreviousStage([
      change({ fromName: "Opportunity", changedAt: "2026-12-02T06:01:00Z" }),
      change({ changedAt: "2026-12-01T02:21:00Z" }),
      change({ changedAt: "2026-12-01T02:20:30Z" }),
    ]),
  ).toEqual(["1 day", "under a minute", null]);
  // The first stage an opportunity entered has no stage before it.
  expect(timeInPreviousStage([change({ fromName: null, fromPosition: null })])).toEqual([null]);
});
