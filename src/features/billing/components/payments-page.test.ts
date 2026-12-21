import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import PaymentsPage from "../../../../app/(crm)/payments/page";

vi.mock("@/lib/permissions/authorization", () => ({ requirePagePermission: async () => ({}) }));
const access = vi.hoisted(() => ({ manage: true }));
vi.mock("@/lib/permissions/policy", () => ({
  canViewBilling: () => true,
  canManageBilling: () => access.manage,
}));
vi.mock("@/components/common/page-header", () => ({
  PageHeader: ({ actions }: { actions: ReactNode }) => createElement("div", null, actions),
}));
vi.mock("@/components/common/filter-form", () => ({
  FilterForm: ({ children }: { children: ReactNode }) => createElement("form", null, children),
}));
vi.mock("@/features/billing/components/payment-dialogs", () => ({
  RecordPaymentButton: () => createElement("button", null, "Record payment"),
}));
vi.mock("@/features/billing/queries/billing.queries", () => ({
  listOpenBills: async () => [],
  listPayments: async () => ({
    rows: [
      {
        id: "payment",
        dealId: "deal",
        dealCode: "DEAL-6FC1B03C",
        firstName: "John",
        lastName: "Dela Cruz",
        unitLabel: "Unit 1B · Tower 2 · Fairfield Heights + Unit 1A · Tower 2 · Fairfield Heights",
        brokerFirstName: "Broker",
        brokerLastName: "Test",
        paidOn: "2026-11-16",
        classification: "monthly",
        method: "bank_transfer",
        referenceNo: "INV-TEST-0001",
        amount: "10000",
      },
      {
        id: "missing-details",
        dealId: "other-deal",
        dealCode: "DEAL-OTHER",
        firstName: "Ana",
        lastName: "Santos",
        unitLabel: "Fairfield Heights",
        brokerFirstName: null,
        brokerLastName: null,
        paidOn: "2026-11-13",
        classification: "reservation",
        method: "cash",
        referenceNo: null,
        amount: "1500",
      },
    ],
    total: 2,
    summary: {
      collected: "11500",
      thisMonth: "11500",
      count: 2,
      thisMonthCount: 2,
      reservation: "1500",
      reservationCount: 1,
      monthly: "10000",
      monthlyCount: 1,
    },
  }),
}));

beforeEach(() => {
  access.manage = true;
});

async function render() {
  return renderToStaticMarkup(await PaymentsPage({ searchParams: Promise.resolve({}) }));
}

it("shows each payment as a row: amount and date, contact and unit, then its details", async () => {
  const html = await render();
  expect(html).not.toContain("<table");
  expect(html.match(/aria-label="Open the bill for/g)).toHaveLength(2);
  for (const text of [
    // Two units: the first, a count, and the full list on hover.
    'title="Unit 1B · Tower 2 · Fairfield Heights + Unit 1A · Tower 2 · Fairfield Heights"',
    "Unit 1B · Tower 2 · Fairfield Heights +1</span>",
    'href="/billing/deal"',
    "DEAL-6FC1B03C",
    "Monthly</span>",
    "Reservation</span>",
    "Bank transfer",
    "Cash",
    "Invoice no. INV-TEST-0001",
    "₱10,000.00",
    "Nov 16, 2026",
    "Team lead: Broker Test",
    "Showing 2 of 2 payments",
    // The total of the payments shown.
    "₱",
  ]) {
    expect(html).toContain(text);
  }
});

it("leads each summary with the amount, the number of payments underneath", async () => {
  const html = (await render()).replace(/<[^>]+>/g, " ");
  expect(html).toContain("Reservation");
  expect(html).toContain("₱1,500.00");
  expect(html).toContain("1 payment");
  expect(html).not.toContain("Paid on");
});

it("lets View billing read payments, with Record payment only for Manage", async () => {
  expect(await render()).toContain("Record payment");
  access.manage = false;
  const html = await render();
  expect(html).not.toContain("Record payment");
  expect(html).toContain("DEAL-6FC1B03C");
  expect(html).toContain("Export");
});

it("filters by payment type with chips that keep the search", async () => {
  const html = renderToStaticMarkup(
    await PaymentsPage({ searchParams: Promise.resolve({ type: "reservation", search: "Ana" }) }),
  );
  expect(html).toContain('aria-label="Payment type"');
  expect(html).toContain('href="?search=Ana&amp;type=monthly"');
  expect(html).toContain('name="type" value="reservation"');
  expect(html).toContain("type=reservation");
});
