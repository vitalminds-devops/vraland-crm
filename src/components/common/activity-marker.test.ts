import { expect, it } from "vitest";
import { activityMarker } from "./activity-marker";

it("picks the most specific marker for an activity type", () => {
  expect(activityMarker("deal.units_released").tone).toBe("amber");
  expect(activityMarker("deal.created").tone).toBe("green");
  expect(activityMarker("contact.archived").tone).toBe("red");
  expect(activityMarker("deal.stage_change_requested").tone).toBe("blue");
  // Anything not listed reads as an edit.
  expect(activityMarker("contact.updated").tone).toBe("gray");
});
