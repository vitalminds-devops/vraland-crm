import { expect, it } from "vitest";
import { developmentPhase } from "./development-list";

it("places each status on the four-step phase bar", () => {
  expect(developmentPhase("planning")).toEqual({ step: 1, tone: "open" });
  expect(developmentPhase("pre_selling")).toEqual({ step: 2, tone: "open" });
  expect(developmentPhase("active")).toEqual({ step: 3, tone: "open" });
  expect(developmentPhase("completed")).toEqual({ step: 4, tone: "done" });
  expect(developmentPhase("inactive")).toEqual({ step: 0, tone: "off" });
});
