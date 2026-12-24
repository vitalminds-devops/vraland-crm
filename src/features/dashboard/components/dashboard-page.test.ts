import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import DashboardPage from "../../../../app/(crm)/dashboard/page";

const fixture = vi.hoisted(() => ({
  enabled: true,
  summary: true,
  billing: true,
  data: {
    currency: "PHP",
    organizationWide: true,
    scope: "organization",
    kpis: {
      activeLeads: 124,
      newContacts: 9,
      collected: 1250000,
      payments: 14,
      availableUnits: 37,
      totalUnits: 60,
      availableParking: 8,
      totalParking: 20,
      soldUnits: 21,
      soldParking: 12,
      collectedAll: 4500000,
      collectedAllPayments: 20,
      expected: 9_000_000,
      expectedLeft: 4_500_000,
    },
    priorities: [
      {
        id: "task",
        source: "task",
        title: "Follow up with the buyer about the two-bedroom unit at Fairfield Heights",
        type: "follow_up",
        priority: "high",
        dueAt: new Date("2026-11-18T18:00:00Z"),
        status: "pending",
      },
    ],
    leads: [
      {
        id: "opportunity",
        title: "Dela Cruz, John · Two-bedroom unit at Fairfield Heights",
        agentName: "Alex Santos",
        daysLeft: 2,
        expiresOn: "2026-11-20",
      },
    ],
    taskLoad: { overdue: 3, dueToday: 5, thisWeek: 8, unscheduled: 2, completedThisWeek: 12 },
    propertyUnits: [
      { id: "p1", title: "Tower 2", status: "active", units: 116, sold: 5 },
      { id: "p2", title: "Sunrise", status: "draft", units: 0, sold: 0 },
    ],
    activities: [],
    revenueSeries: [
      { month: "Oct 26", closedSales: 4200000, paid: 0, forecast: 0 },
      { month: "Nov 26", closedSales: 3100000, paid: 0, forecast: 2700000 },
      { month: "Dec 26", closedSales: 0, paid: 0, forecast: 5400000 },
    ],
    pipeline: {
      open: [
        { name: "Leads", value: 1 },
        { name: "Opportunity", value: 12 },
      ],
      periods: [
        { label: "November", won: 1, lost: 6, value: 100_100_000 },
        { label: "October", won: 0, lost: 0, value: 0 },
        { label: "All time", won: 5, lost: 9, value: 300_000_000 },
      ],
    },
  },
}));

vi.mock("@/lib/permissions/authorization", () => ({ requirePagePermission: vi.fn() }));
vi.mock("@/components/common/url-param-select", () => ({
  UrlParamSelect: ({ value }: { value: string }) =>
    createElement("select", { "data-period": value }),
}));
vi.mock("@/features/dashboard/queries/dashboard.queries", () => ({
  getDashboardData: async () => ({
    ...fixture.data,
    sections: {
      kpis: {
        leads: fixture.enabled,
        properties: fixture.enabled,
        pipeline: fixture.enabled,
        collected: fixture.enabled && fixture.billing,
      },
      revenue: fixture.enabled,
      summary: fixture.enabled && fixture.summary,
      pipeline: fixture.enabled,
      tasks: fixture.enabled,
      viewings: fixture.enabled,
      closings: fixture.enabled,
      taskLoad: fixture.enabled,
      inventory: fixture.enabled,
      activity: fixture.enabled,
    },
  }),
}));
vi.mock("@/features/dashboard/components/dashboard-charts", () => ({
  SalesByMonth: (props: unknown) =>
    createElement("div", { id: "revenue-preview", "data-chart": JSON.stringify(props) }),
}));

beforeEach(() => {
  fixture.enabled = true;
  fixture.summary = true;
  fixture.billing = true;
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-18T04:00:00Z"));
});
afterEach(() => vi.useRealTimers());

async function render(period?: string) {
  return renderToStaticMarkup(await DashboardPage({ searchParams: Promise.resolve({ period }) }));
}

it("puts upcoming work before charts and distinguishes sales values from payments", async () => {
  const html = await render();
  expect(html.indexOf("This week")).toBeLessThan(html.indexOf("Sales by month"));
  expect(html).not.toContain("Open opportunities");
  expect(html).toContain("Sale value, not payments");
  expect(html).not.toContain("+25%");
  expect(html).toContain('href="/deals/opportunity"');
  expect(html).not.toContain("Recent activity");
});

it("keeps long task and closing names readable", async () => {
  const html = await render();
  expect(html).toContain(fixture.data.priorities[0].title);
  expect(html).toContain(fixture.data.leads[0].title);
  expect(html).not.toMatch(/class="[^"]*truncate[^"]*"[^>]*>Follow up/);
  expect(html).not.toMatch(/class="[^"]*truncate[^"]*"[^>]*>Dela Cruz/);
});

it("keeps panels hidden when dashboard permissions are absent", async () => {
  fixture.enabled = false;
  const html = await render();
  expect(html).toContain("No dashboard panels for your role");
  expect(html).not.toContain("This week");
  expect(html).not.toContain("Sales by month");
});

it("shows this month's payments as one count, and units sold", async () => {
  const html = (await render()).replace(/<[^>]+>/g, " ");
  // Won sales are in the chart, not a card; open reservations are no longer a figure.
  expect(html).not.toContain("Total sales");
  expect(html).not.toContain("Reservation value");
  expect(html).toContain("14 payments");
  expect(html).toContain("Units sold");
  expect(html).toContain("/ 60");
  expect(html).toContain("37 available");
  expect(html).toContain("Parking sold");
  expect(html).toContain("8 available");
});

it("distinguishes collected all time, collected this month and expected", async () => {
  const html = (await render()).replace(/<[^>]+>/g, " ");
  expect(html).not.toContain("Won sales value");
  expect(html).toMatch(/Payments collected\s+·\s+all time/);
  expect(html).toContain("₱4.5M");
  expect(html).toContain("20 payments");
  expect(html).toMatch(/Expected\s+·\s+all time/);
  expect(html).toContain("₱9M");
  expect(html).toContain("₱4.5M left to collect");
  expect(html).toMatch(/Payments collected\s+·\s+Nov/);
  expect(html).toContain("₱1.3M");
});

it("shows the key figures first, then each property's units sold in Properties", async () => {
  const html = await render();
  expect(html).toContain('aria-label="Key figures"');
  expect(html).toContain(">Properties<");
  expect(html.indexOf("Key figures")).toBeLessThan(html.indexOf(">Properties<"));
  const text = html.replace(/<[^>]+>/g, " ");
  expect(text).toContain("Tower 2");
  expect(text).toMatch(/5\s+\/ 116/);
  expect(text).toContain("No units yet");
  // Summary is gone; its readings are cards or panels now.
  expect(html).not.toContain(">Summary<");
});

it("shows Active contacts and New contacts this month with the key figures", async () => {
  const html = await render();
  const strip = html.slice(html.indexOf("Key figures"), html.indexOf(">This week<"));
  for (const text of ["Active contacts", "124", "New contacts", "since 1 Nov"])
    expect(strip).toContain(text);
});

it("leaves every money card off without View billing", async () => {
  fixture.billing = false;
  const html = (await render()).replace(/<[^>]+>/g, " ");
  expect(html).not.toContain("Payments collected");
  expect(html).not.toContain("Expected");
});

it("lists open leads with the days each has left", async () => {
  const html = (await render()).replace(/<[^>]+>/g, " ");
  expect(html).toContain("Leads");
  expect(html).toContain("Leads expiring");
  expect(html).toMatch(/2 days\s+·/);
  expect(html).not.toContain("Closing in the next 30 days");
});

it("shows the pipeline: open stages as bars, then won, lost and win rate", async () => {
  const html = await render();
  for (const text of ["Open now", "Leads", "Closed · 7", "November", "All time", "Win rate", "14%"])
    expect(html).toContain(text);
  expect(html).not.toContain("Opportunities by stage");
});

it("counts the period figures from 1 January with Year to date", async () => {
  const html = await render("year");
  expect(html).toContain('data-period="year"');
  const text = html.replace(/<[^>]+>/g, " ");
  expect(text).toMatch(/Payments collected\s+·\s+2026/);
  expect(text).toMatch(/New contacts\s+·\s+2026/);
  expect(text).toContain("since 1 Jan");
});

it("counts the whole of a chosen year", async () => {
  const text = (await render("2026")).replace(/<[^>]+>/g, " ");
  expect(text).toMatch(/New contacts\s+·\s+2026/);
  expect(text).toContain("in 2026");
});
