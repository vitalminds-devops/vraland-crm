import { expect, it, vi } from "vitest";

vi.mock("@/lib/permissions/authorization", () => ({
  getAuthorizationContext: async () => ({ organizationId: "org", userId: "me", permissions: [] }),
}));
vi.mock("@/lib/permissions/policy", () => ({ canViewBilling: () => true }));

const row = (dealId: string, total: string, paid: string) => ({
  dealId,
  billId: `bill-${dealId}`,
  dealCode: dealId.toUpperCase(),
  contactId: "c",
  firstName: "Ana",
  lastName: dealId,
  title: dealId,
  unitLabel: "Unit 1",
  unitCode: null,
  developmentName: null,
  stageName: "Reservation",
  status: "partial",
  brokerFirstName: null,
  brokerLastName: null,
  total,
  paid,
});
const section = (schedule: { dueOn: string; amount: string }[], total: string) => ({
  id: "line",
  label: "Unit 1",
  parking: false,
  total,
  paid: "0",
  schedule,
});
const payment = (amount: string, paidOn = "2026-12-01") => ({
  amount,
  paidOn,
  billItemId: "line",
});

// A: made before lines, ₱500,000 unpaid. B: up to date. C: ₱1,000 late since Nov 1.
const bills: Record<string, unknown> = {
  a: { dealId: "a", total: "500000.00", lines: [], sections: [], payments: [] },
  b: {
    dealId: "b",
    total: "2000.00",
    lines: [],
    sections: [section([{ dueOn: "2027-01-10", amount: "2000.00" }], "2000.00")],
    payments: [],
  },
  c: {
    dealId: "c",
    total: "2000.00",
    lines: [],
    sections: [
      section(
        [
          { dueOn: "2026-11-01", amount: "1000.00" },
          { dueOn: "2027-01-01", amount: "1000.00" },
        ],
        "2000.00",
      ),
    ],
    payments: [payment("0.00")],
  },
};
vi.mock("@/features/billing/queries/billing.queries", () => ({
  billStatuses: ["unpaid", "partial", "paid"],
  listBilling: async () => ({
    rows: [row("a", "500000.00", "0"), row("b", "2000.00", "0"), row("c", "2000.00", "0")],
  }),
  getDealsBilling: async (dealIds: string[]) => dealIds.map((dealId) => bills[dealId]).filter(Boolean),
}));

const { GET } = await import("../../../../app/api/billing/export/route");
const aging = async (extra = "") => {
  const response = await GET(
    new Request(
      `http://localhost/api/billing/export?view=aging&format=csv&asOf=2026-12-23${extra}`,
    ),
  );
  // Cells unquoted, so "500,000.00" reads as 500,000.00.
  return (await response.text())
    .replace(/^﻿/, "")
    .split("\n")
    .map((line) =>
      [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(,|$)/g)]
        .slice(0, -1)
        .map(([, cell]) => cell.replace(/^"|"$/g, "").replace(/""/g, '"')),
    );
};

it("puts what an unscheduled bill owes under No schedule instead of showing it as nothing", async () => {
  const [heading, ...rows] = await aging();
  const at = (name: string) => heading.indexOf(name);
  expect(at("No schedule")).toBeGreaterThan(-1);
  const a = rows.find((cells) => cells[0] === "A")!;
  expect(a[at("No schedule")]).toBe("500,000.00");
  expect(a[at("Total balance")]).toBe("500,000.00");
});

it("leaves cells empty where nothing is owed, and keeps 0.00 in the totals row", async () => {
  const [heading, ...rows] = await aging();
  const at = (name: string) => heading.indexOf(name);
  const b = rows.find((cells) => cells[0] === "B")!;
  expect(b[at("Total overdue")]).toBe("");
  expect(b[at("Not yet due")]).toBe("2,000.00");
  const totals = rows.find((cells) => cells[0] === "Total")!;
  expect(totals[at("Total overdue")]).toBe("1,000.00");
});

it("lists only bills that are late with late=1", async () => {
  const rows = await aging("&late=1");
  const codes = rows.slice(1).map((cells) => cells[0]);
  expect(codes).toContain("C");
  expect(codes).not.toContain("A");
  expect(codes).not.toContain("B");
});
