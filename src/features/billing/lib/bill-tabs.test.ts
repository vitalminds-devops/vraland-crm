import { expect, it } from "vitest";
import { billTabHref, dueIn, nextDue, parseBillTab, requirementItems } from "./bill-tabs";

it("parses the tab, falling back to Overview", () => {
  expect(parseBillTab("payments")).toBe("payments");
  expect(parseBillTab("nope")).toBe("overview");
  expect(parseBillTab(["bill"])).toBe("overview");
  expect(parseBillTab(undefined)).toBe("overview");
  expect(billTabHref("d", "overview")).toBe("/billing/d");
  expect(billTabHref("d", "bill")).toBe("/billing/d?tab=bill");
});

it("finds the earliest unpaid row over every line", () => {
  const row = (dueOn: string, amount: string) => ({ label: dueOn, dueOn, amount });
  const sections = [
    {
      id: "a",
      label: "2A",
      paid: "100",
      schedule: [row("2026-01-01", "100"), row("2026-03-01", "50")],
    },
    { id: "b", label: "2B", paid: "0", schedule: [row("2026-02-01", "70")] },
  ];
  expect(nextDue(sections, "2026-02-15")).toEqual({
    id: "b",
    label: "2B",
    dueOn: "2026-02-01",
    amount: "70",
  });
  expect(nextDue([{ ...sections[0], paid: "150" }], "2026-01-01")).toBeNull();
});

it("says how far off a due date is", () => {
  expect(dueIn("2026-12-09", "2026-12-21")).toEqual({ label: "12 days overdue", overdue: true });
  expect(dueIn("2026-12-20", "2026-12-21")).toEqual({ label: "1 day overdue", overdue: true });
  expect(dueIn("2026-12-21", "2026-12-21")).toEqual({ label: "Due today", overdue: false });
  expect(dueIn("2026-12-24", "2026-12-21")).toEqual({ label: "Due in 3 days", overdue: false });
});

it("lists required documents and one signed CTS per line, without the contact's own CTS", () => {
  const items = requirementItems(
    [
      { id: "r1", documentType: "valid_id", label: "Valid ID", documentId: "doc" },
      { id: "r3", documentType: "contract_to_sell", label: "Contract to sell", documentId: null },
    ],
    [{ id: "l1", label: "2A", documentId: null }],
  );
  expect(items.map((item) => [item.label, item.line, Boolean(item.documentId)])).toEqual([
    ["Valid ID", false, true],
    ["Contract to sell · 2A", true, false],
  ]);
});
