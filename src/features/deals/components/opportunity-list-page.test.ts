import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import DealListPage from "../../../../app/(crm)/pipeline/list/page";

const row = {
  code: "OPP-1",
  title: "Maria Santos",
  dealType: "sale",
  currency: "PHP",
  stageName: "Reservation",
  propertyTitle: null,
  developmentName: null,
  floorLabel: null,
  unitCode: null,
  agentLastName: "Cruz",
};
vi.mock("@/lib/permissions/authorization", () => ({ requirePagePermission: async () => ({}) }));
vi.mock("@/lib/permissions/policy", () => ({ hasPermission: () => false }));
vi.mock("@/features/deals/queries/deal.queries", () => ({
  listDeals: async () => ({
    rows: [
      {
        ...row,
        id: "a",
        status: "open",
        amount: "2500000",
        probability: "75.00",
        expectedCloseDate: "2026-12-15",
        agentFirstName: "Ana",
      },
      {
        ...row,
        id: "b",
        status: "won",
        amount: null,
        probability: "100.00",
        expectedCloseDate: null,
        agentFirstName: null,
      },
    ],
    total: 2,
    pages: 1,
    stages: [],
  }),
}));
vi.mock("@/components/common/page-header", () => ({ PageHeader: () => null }));
vi.mock("@/components/common/filter-form", () => ({
  FilterForm: ({ children }: { children: ReactNode }) => createElement("form", null, children),
}));

it("shows each opportunity as a card with its value, probability and close date", async () => {
  const html = renderToStaticMarkup(await DealListPage({ searchParams: Promise.resolve({}) }));
  expect(html).not.toContain("<table");
  expect(html.match(/aria-label="Open Maria Santos"/g)).toHaveLength(2);
  expect(html).toContain("₱2,500,000");
  expect(html).toContain("75%");
  expect(html).toContain('aria-valuenow="75"');
  expect(html).toContain("Closes Dec 15, 2026");
  expect(html).toContain("Assigned to: Ana Cruz");
  // A won opportunity with no value, agent or date still reads plainly.
  expect(html).toContain("Won");
  expect(html).toContain("No value yet");
  expect(html).toContain("Assigned to: Unassigned");
  expect(html).toContain("No close date");
  expect(html).toContain("Showing 2 of 2 opportunities");
});
