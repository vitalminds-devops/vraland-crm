import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import CampaignsPage from "../../../../app/(crm)/marketing/campaigns/page";
import SmsTemplatesPage from "../../../../app/(crm)/marketing/sms-templates/page";

vi.mock("@/lib/permissions/authorization", () => ({
  requirePagePermission: async () => ({ permissions: new Set(["marketing.view"]) }),
}));
vi.mock("@/components/common/page-header", () => ({ PageHeader: () => null }));
vi.mock("@/components/common/back-button", () => ({ BackButton: () => null }));
vi.mock("@/features/marketing/components/marketing-nav", () => ({ MarketingNav: () => null }));
vi.mock("@/features/marketing/components/campaign-filters", () => ({
  CampaignFilters: () => null,
}));
vi.mock("@/features/marketing/components/template-filters", () => ({
  TemplateFilters: () => null,
}));
vi.mock("@/features/marketing/components/list-pagination", () => ({ ListPagination: () => null }));
vi.mock("@/features/marketing/components/campaign-actions", () => ({
  CampaignRowActions: () => null,
}));
vi.mock("@/features/marketing/components/template-toggle", () => ({ TemplateToggle: () => null }));
vi.mock("@/features/marketing/queries/marketing.queries", () => ({
  listCampaigns: async () => ({
    rows: [
      {
        id: "c1",
        name: "December promo",
        channel: "sms",
        status: "sent",
        emailTemplateName: null,
        smsTemplateName: "Promo SMS",
        recipientCount: 200,
        sentCount: 150,
        failedCount: 3,
        scheduledAt: null,
        createdAt: new Date("2026-11-30T02:00:00Z"),
      },
    ],
    page: 1,
    pages: 1,
    pageSize: 25,
  }),
  getTemplateCategories: async () => [],
  listSmsTemplates: async () => ({
    rows: [
      {
        id: "t1",
        name: "Reminder",
        category: null,
        body: "Hi, your viewing is tomorrow.",
        isActive: false,
        updatedAt: new Date("2026-11-30T02:00:00Z"),
      },
    ],
    page: 1,
    pages: 1,
    pageSize: 25,
  }),
}));

it("shows each campaign as a card with its sent progress and failures", async () => {
  const html = renderToStaticMarkup(await CampaignsPage({ searchParams: Promise.resolve({}) }));
  expect(html).not.toContain("<table");
  for (const text of [
    'href="/marketing/campaigns/c1"',
    "Promo SMS",
    "Not scheduled",
    "of 200 sent",
    'aria-valuenow="75"',
    "3 failed",
    // SMS campaigns get the blue tile.
    "text-brand-4",
  ])
    expect(html).toContain(text);
});

it("shows each SMS template as a card with its text, length and status", async () => {
  const html = renderToStaticMarkup(await SmsTemplatesPage({ searchParams: Promise.resolve({}) }));
  expect(html).not.toContain("<table");
  for (const text of [
    'href="/marketing/sms-templates/t1"',
    "Hi, your viewing is tomorrow.",
    "29 characters",
    "Uncategorized",
    "Inactive",
  ])
    expect(html).toContain(text);
});
