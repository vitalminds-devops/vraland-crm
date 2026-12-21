import { expect, it } from "vitest";
import { dealTabHref, humanize, parseDealTab, personName } from "./deal-tabs";

it("parses the tab, falling back to Overview", () => {
  expect(parseDealTab("history")).toBe("history");
  expect(parseDealTab("nope")).toBe("overview");
  expect(parseDealTab(["tasks"])).toBe("overview");
  expect(parseDealTab(undefined)).toBe("overview");
  expect(dealTabHref("d", "overview")).toBe("/deals/d");
  expect(dealTabHref("d", "tasks")).toBe("/deals/d?tab=tasks");
});

it("names people and labels", () => {
  expect(personName("Ana", null)).toBe("Ana");
  expect(personName(null, " ")).toBeNull();
  expect(humanize("in_progress")).toBe("In progress");
});
