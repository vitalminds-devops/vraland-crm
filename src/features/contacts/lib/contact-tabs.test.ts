import { expect, it } from "vitest";
import { contactTabHref, parseContactTab } from "./contact-tabs";

it("parses the tab, falling back to Overview", () => {
  expect(parseContactTab("notes")).toBe("notes");
  expect(parseContactTab("documents")).toBe("documents");
  expect(parseContactTab("details")).toBe("overview");
  expect(parseContactTab("nope")).toBe("overview");
  expect(parseContactTab(["notes"])).toBe("overview");
  expect(parseContactTab(undefined)).toBe("overview");
  expect(contactTabHref("c", "overview")).toBe("/contacts/c");
  expect(contactTabHref("c", "notes")).toBe("/contacts/c?tab=notes");
  expect(contactTabHref("c", "notes")).toBe("/contacts/c?tab=notes");
});
