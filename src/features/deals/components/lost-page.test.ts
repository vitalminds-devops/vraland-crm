import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import LostPage from "../../../../app/(crm)/pipeline/lost/page";

vi.mock("@/lib/permissions/authorization", () => ({ requirePagePermission: async () => ({}) }));
vi.mock("@/components/common/page-header", () => ({ PageHeader: () => null }));
vi.mock("@/components/common/back-button", () => ({ BackButton: () => null }));
vi.mock("@/features/deals/queries/deal.queries", () => ({
  getLostAnalysis: async () => ({
    summary: { count: 4, value: "9000000" },
    reasons: [
      { name: "Price too high", count: 3, value: "6000000" },
      { name: null, count: 1, value: "3000000" },
    ],
    agents: [{ firstName: null, lastName: null, count: 4, value: "9000000" }],
    monthly: [
      { month: "2026-11", count: 3, value: "6000000" },
      { month: null, count: 1, value: "3000000" },
    ],
  }),
}));

it("shows each breakdown as ranked rows with each row's share of lost opportunities", async () => {
  const html = renderToStaticMarkup(await LostPage());
  expect(html).not.toContain("<table");
  for (const text of [
    "₱9,000,000",
    "Price too high",
    "No reason given",
    "Unassigned",
    "Nov 2026",
    "No close date",
    "2 reasons",
    "1 person",
  ])
    expect(html).toContain(text);
  // 3 of 4 lost, and the single agent holds all of them.
  expect(html).toContain('aria-valuenow="75"');
  expect(html).toContain('aria-valuenow="100"');
});
