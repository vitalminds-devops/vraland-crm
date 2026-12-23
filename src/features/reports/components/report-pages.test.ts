import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import SalesPage from "../../../../app/(crm)/reports/sales/page";
import ForecastPage from "../../../../app/(crm)/reports/forecast/page";
import AgentsPage from "../../../../app/(crm)/reports/agents/page";
import { GET } from "../../../../app/api/reports/[report]/export/route";
import { reportMonth } from "../lib/report-metrics";

const fixture = vi.hoisted(() => ({ empty: false, canSeeBilling: true }));
vi.mock("@/lib/permissions/authorization", () => ({
  requirePagePermission: vi.fn(),
  getAuthorizationContext: async () => ({}),
}));
vi.mock("@/lib/permissions/policy", () => ({ hasPermission: () => true }));
vi.mock("@/features/reports/components/report-charts", () => {
  const chart = (kind: string) =>
    function ChartFixture(props: unknown) {
      return createElement("div", {
        "data-report-chart": kind,
        "data-props": JSON.stringify(props),
      });
    };
  return {
    SalesTrendChart: chart("sales"),
    ForecastChart: chart("pipeline"),
    ArimaForecastChart: chart("arima"),
  };
});
vi.mock("@/features/reports/queries/commission-report.queries", () => ({
  COMMISSION_REPORT_LIMIT: 10_000,
  getCommissionReport: async () => ({ people: [], total: 0 }),
}));
vi.mock("@/features/reports/queries/report.queries", () => ({
  getReportOptions: async () => ({
    agents: [{ id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", name: "Ana Santos" }],
    developments: [{ id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", name: "Fairfield Heights" }],
    propertyTypes: ["condominium"],
  }),
  getSalesReport: async () => ({
    currency: "PHP",
    summary: {
      closedDeals: fixture.empty ? 0 : 28,
      salesValue: 56000000,
      averageDealValue: 2000000,
      pipelineValue: 18500000,
      pipelineDeals: 12,
      expectedClosings: 4,
      expectedClosingValue: 8000000,
    },
    trend: fixture.empty
      ? []
      : [
          { month: "2026-10", deals: 2, value: 4000000 },
          { month: "2026-11", deals: 3, value: 6000000 },
        ],
    closedDeals: fixture.empty
      ? []
      : [
          {
            id: "deal",
            title: "Dela Cruz, John · Unit 2A · Fairfield Heights",
            amount: 2000000,
            actualCloseDate: "2026-11-17",
            agentName: "Ana Santos",
            propertyTitle: "Two-bedroom condominium",
          },
        ],
  }),
  getForecastReport: async () => ({
    currency: "PHP",
    summary: { deals: 12, gross: 18500000, weighted: 9250000 },
    monthly: fixture.empty
      ? []
      : [
          { month: "2026-11", gross: 8000000, weighted: 4800000 },
          { month: "2026-12", gross: 10500000, weighted: 4450000 },
        ],
    stages: fixture.empty
      ? []
      : [
          { stage: "Reservation", deals: 8, gross: 12000000, weighted: 7200000 },
          { stage: "Opportunity", deals: 4, gross: 6500000, weighted: 2050000 },
        ],
    arima: {
      model: fixture.empty ? null : "ARIMA(0,1,0) with drift",
      observations: fixture.empty ? 0 : 12,
      trainedThrough: "2026-10",
      history: [
        { month: "2026-08", value: 3000000 },
        { month: "2026-09", value: 4000000 },
        { month: "2026-10", value: 4500000 },
      ],
      forecast: fixture.empty
        ? []
        : [
            { month: "2026-11", value: 5000000, lower: 3500000, upper: 6500000 },
            { month: "2026-12", value: 5500000, lower: 3700000, upper: 7300000 },
          ],
    },
  }),
  getAgentReport: async () => ({
    currency: "PHP",
    canSeeBilling: fixture.canSeeBilling,
    agents: fixture.empty
      ? []
      : [
          {
            id: "agent",
            name: "Ana Santos",
            activeLeads: 15,
            closedDeals: 4,
            soldUnits: 5,
            soldUnitsByType: [
              { type: "Studio", count: 3 },
              { type: "2BR", count: 2 },
            ],
            salesValue: 8000000,
            activities: 45,
            deals: 8,
            conversionRate: 20,
            board: { leads: 6, opportunities: 3, won: 2 },
            sales: 3,
            collected: 450000,
            commission: 240000,
          },
          {
            id: "agent2",
            name: "Leo Reyes",
            activeLeads: 7,
            closedDeals: 2,
            soldUnits: 0,
            soldUnitsByType: [],
            salesValue: 4000000,
            activities: 21,
            deals: 5,
            conversionRate: 10,
            board: { leads: 4, opportunities: 2, won: 1 },
            sales: 1,
            collected: 15000,
            commission: 60000,
          },
        ],
  }),
}));
beforeEach(() => {
  fixture.empty = false;
  fixture.canSeeBilling = true;
});
const search = {
  from: "2026-01-01",
  to: "2026-11-30",
  agent: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  development: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  propertyType: "condominium",
};
const pages = {
  sales: SalesPage,
  forecast: ForecastPage,
  agents: AgentsPage,
};
async function render(kind: keyof typeof pages) {
  return renderToStaticMarkup(await pages[kind]({ searchParams: Promise.resolve(search) }));
}

it.each(["sales", "forecast"] as const)(
  "shows all applicable filters and exports the chosen range on %s",
  async (kind) => {
    const html = await render(kind);
    expect(html).toContain('name="development"');
    expect(html).toContain('name="propertyType"');
    expect(html).toContain("Apply filters");
    expect(html).toContain("development=bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
    expect(html).toContain('aria-current="page"');
  },
);

it("avoids hidden property filters on the agent report and shows its results", async () => {
  const html = await render("agents");
  expect(html).not.toContain('name="development"');
  expect(html).not.toContain("development=bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");
  expect(html).toContain("Won / leads");
  expect(html).toContain("Rank by");
  expect(html).toContain(
    'href="/reports/agents?from=2026-01-01&amp;to=2026-11-30&amp;agent=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa&amp;rank=units"',
  );
  // The summary doesn't repeat Results' people count or list activities.
  expect(html).not.toContain("People included");
  expect(html).not.toContain(">Activities</dt>");
  // The breakdown counts cards as the pipeline board shows them now.
  for (const label of ["Leads", "Opportunity", "Won"]) expect(html).toContain(`>${label}</dt>`);
  expect(html).toContain("Units by type");
  expect(html).toContain("Studio");
  expect(html).toContain("2BR");
});

it("keeps the pipeline forecast ahead of the separately explained historical projection", async () => {
  const html = await render("forecast");
  expect(html.indexOf("Pipeline by expected close month")).toBeLessThan(
    html.indexOf("Historical sales projection"),
  );
  expect(html).toContain("separate from the selected pipeline period");
  expect(html).toContain("Oct 2026");
  expect(html).toContain("₱9,250,000.00");
  expect(html).not.toContain("Agent, source");
});

it("explains sales timing and the limited on-screen list", async () => {
  const html = await render("sales");
  expect(html).toContain("Sales values are not payments collected");
  expect(html).toContain("Showing 1 of 28 won opportunities");
  expect(html).toContain("up to 10,000 rows");
});

it("labels report months", () => {
  expect(reportMonth("2026-11")).toBe("Nov 2026");
});

it("uses the same agent ratio label in the Excel export", async () => {
  const response = await GET(
    new Request("http://localhost/api/reports/agents/export?from=2026-01-01&to=2026-11-30"),
    { params: Promise.resolve({ report: "agents" }) },
  );
  expect(response.status).toBe(200);
  expect(response.headers.get("Content-Type")).toContain("spreadsheetml");
  // The workbook is stored uncompressed, so its sheet text is readable as is.
  const sheet = await response.text();
  expect(sheet).toContain("Won / leads (%)");
  expect(sheet).toContain(">Units sold</t>");
  expect(sheet).toContain(">Units sold by type</t>");
  expect(sheet).toContain("Studio: 3; 2BR: 2");
});

it("no longer exports the removed lead conversion report", async () => {
  const response = await GET(
    new Request("http://localhost/api/reports/conversion/export?from=2026-01-01&to=2026-11-30"),
    { params: Promise.resolve({ report: "conversion" }) },
  );
  expect(response.status).toBe(404);
});

it("shows report lists as rows, ranked by the chosen figure", async () => {
  for (const kind of ["sales", "forecast", "agents"] as const)
    expect(await render(kind)).not.toContain("<table");
  const agents = await render("agents");
  // Ranked by sales value by default: Ana's ₱8,000,000 leads Leo's ₱4,000,000.
  expect(agents.indexOf("Ana Santos")).toBeLessThan(agents.indexOf("Leo Reyes"));
  expect(agents).toContain(">Won / leads (period)</dt>");
  expect(agents).toContain("20%");
  const forecast = await render("forecast");
  expect(forecast).toContain("8 opportunities");
  expect(forecast).toContain("Between ₱3,500,000.00 and ₱6,500,000.00");
  const sales = await render("sales");
  expect(sales).toContain('href="/deals/deal"');
  expect(sales).toContain("Assigned to: Ana Santos");
});

it("uses sales value for viewers without billing access and hides payment metrics", async () => {
  fixture.canSeeBilling = false;
  const html = await render("agents");
  expect(html).not.toContain("rank=collected");
  expect(html).not.toContain(">Payments</dt>");
  expect(html).not.toContain(">Collected</dt>");
  expect(html).not.toContain("₱465,000");
});

it("shows each agent's sales and amount collected beside their sales value", async () => {
  const html = await render("agents");
  for (const label of ["Units", "Sales value", "Collected", "Payments", "Won"])
    expect(html).toContain(`>${label}</dt>`);
  // Totals: 4 sales and ₱465,000 collected across the two agents.
  expect(html).toContain("Reservations paid");
  expect(html).toContain("₱465,000");
  // Commissions: ₱300,000 earned across the two.
  expect(html).toContain("₱300,000");
});
