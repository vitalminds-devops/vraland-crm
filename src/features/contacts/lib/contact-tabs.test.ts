import { expect, it } from "vitest";
import { contactTabHref, parseContactTab } from "./contact-tabs";

it("parses the tab, falling back to Details", () => {
  expect(parseContactTab("notes")).toBe("notes");
  expect(parseContactTab("documents")).toBe("documents");
  expect(parseContactTab("nope")).toBe("details");
  expect(parseContactTab(["notes"])).toBe("details");
  expect(parseContactTab(undefined)).toBe("details");
  expect(contactTabHref("c", "details")).toBe("/contacts/c");
  expect(contactTabHref("c", "notes")).toBe("/contacts/c?tab=notes");
});
