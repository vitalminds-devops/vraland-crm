import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import BillingPage from "../../../../app/(crm)/billing/page";

const fixture = vi.hoisted(() => ({
  canManage: true,
  rows: [
    { dealId: "new", billId: null, status: "unbilled", total: null, paid: "0" },
    { dealId: "unpaid", billId: "bill-unpaid", status: "unpaid", total: "1000", paid: "0" },
    { dealId: "partial", billId: "bill-partial", status: "partial", total: "1000", paid: "400" },
    { dealId: "paid", billId: "bill-paid", status: "paid", total: "1000", paid: "1000" },
  ],
}));
vi.mock("@/lib/permissions/authorization", () => ({ requirePagePermission: async () => ({}) }));
vi.mock("@/features/billing/queries/billing.queries", () => ({
  billStatuses: ["unbilled", "unpaid", "partial", "paid"],
  listBilling: async () => ({
    rows: fixture.rows.map((row) => ({
      ...row,
      title: row.dealId,
      dealCode: "DEAL",
      stageName: "Opportunity",
      contactId: null,
      brokerFirstName: "Broker",
      brokerLastName: "Name",
      unitLabel: "Unit 1A",
    })),
    total: 4,
    counts: { all: 10, unbilled: 1, unpaid: 2, partial: 3, paid: 4 },
    canManage: fixture.canManage,
    summary: {
      unbilled: 1,
      billed: 3,
      billedInactive: 1,
      billedLines: 5,
      billedAmount: "3000",
      collected: "1400",
    },
  }),
}));
vi.mock("@/components/common/page-header", () => ({ PageHeader: () => null }));
vi.mock("@/components/common/filter-form", () => ({
  FilterForm: ({ children }: { children: ReactNode }) => createElement("form", null, children),
}));
vi.mock("@/features/billing/components/payment-dialogs", () => ({
  RecordPaymentButton: ({ billId, balance }: { billId: string; balance: string }) =>
    createElement("button", { "data-bill": billId, "data-balance": balance }, "Record payment"),
}));
beforeEach(() => {
  fixture.canManage = true;
});

async function render(status?: string) {
  return renderToStaticMarkup(
    await BillingPage({ searchParams: Promise.resolve({ status, search: "Juan" }) }),
  );
}

it("shows each opportunity as a table row with its agent, and create or open actions", async () => {
  const html = await render();
  expect(html).not.toContain("<table");
  expect(html.match(/aria-label="Open the bill for/g)).toHaveLength(3);
  expect(html).toContain('aria-label="Create the bill for new"');
  expect(html).not.toContain("Bill a contact");
  expect(html).toContain("Create bill");
  // Payments are recorded on the bill itself, not from the list.
  expect(html).not.toContain("data-bill=");
  expect(html).toContain(">Assigned to</span>");
  expect(html).toContain("Broker Name");
  expect(html).toContain("Fully paid");
  expect(html).toContain("Partially paid · 40%");
  // Footer totals: paid 0 + 400 + 1000, balance 1000 + 600 + 0.
  expect(html).toContain("1,400.00");
  expect(html).toContain("1,600.00");
});

it("keeps the selected status when searching and provides a filter for all bills", async () => {
  const html = await render("partial");
  expect(html).toContain('name="status" value="partial"');
  expect(html).toContain('href="?search=Juan"');
  expect(html).toContain('aria-current="true"');
});

it("keeps the workspace read-only for bill viewers", async () => {
  fixture.canManage = false;
  const html = await render();
  expect(html).not.toContain("Create bill");
  expect(html).not.toContain("Record payment");
  expect(html.match(/aria-label="Open the bill for/g)).toHaveLength(4);
});

it("shows status counts without the redundant card header", async () => {
  const html = await render("partial");
  const tabs = html.match(/<nav[\s\S]*?<\/nav>/)?.[0] ?? "";
  for (const [label, count] of [
    ["All bills", 10],
    ["Not billed", 1],
    ["Billed · unpaid", 2],
    ["Partially paid", 3],
    ["Fully paid", 4],
  ]) {
    expect(tabs).toMatch(new RegExp(`${label}<span[^>]*>${count}</span>`));
  }
  expect(html).not.toContain("Clients &amp; bills");
  expect(html).not.toContain("Unbilled and unpaid opportunities appear first.");
});

it("says what Billed covers: active opportunities, their lines, and lost or cancelled apart", async () => {
  expect(await render()).toContain("2 opportunities · 5 units &amp; parking · 1 lost or cancelled");
});
