import { expect, it } from "vitest";
import { billTabHref, billToDo, nextDue, parseBillTab } from "./bill-tabs";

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
    { label: "2A", paid: "100", schedule: [row("2026-01-01", "100"), row("2026-03-01", "50")] },
    { label: "2B", paid: "0", schedule: [row("2026-02-01", "70")] },
  ];
  expect(nextDue(sections, "2026-02-15")).toEqual({
    label: "2B",
    dueOn: "2026-02-01",
    amount: "70",
    overdue: true,
  });
  expect(nextDue([{ ...sections[0], paid: "150" }], "2026-01-01")).toBeNull();
});

it("lists what is left: waiting ARs, missing documents and signed CTS", () => {
  const todo = billToDo({
    canCreateBill: false,
    waitingReceipts: 2,
    requirements: [
      { id: "r1", documentType: "valid_id", label: "Valid ID", documentId: "doc" },
      { id: "r2", documentType: "proof_of_billing", label: "Proof of billing", documentId: null },
      { id: "r3", documentType: "contract_to_sell", label: "Contract to sell", documentId: null },
    ],
    ctsLines: [
      { id: "l1", label: "2A", documentId: null },
      { id: "l2", label: "2B", documentId: "doc" },
    ],
  });
  expect(todo.map((item) => [item.label, item.tab])).toEqual([
    ["Record 2 waiting ARs", "payments"],
    ["Proof of billing", "documents"],
    ["Signed CTS · 2A", "documents"],
  ]);
  expect(
    billToDo({ canCreateBill: true, waitingReceipts: 0, requirements: [], ctsLines: [] }),
  ).toEqual([{ key: "bill", label: "Create the bill", tab: "bill" }]);
});
