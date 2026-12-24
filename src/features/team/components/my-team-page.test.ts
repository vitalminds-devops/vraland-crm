import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import MyTeamPage from "../../../../app/(crm)/my-team/page";

vi.mock("@/lib/permissions/authorization", () => ({ getAuthorizationContext: async () => ({}) }));
vi.mock("@/lib/permissions/policy", () => ({ canViewTeam: () => true }));
vi.mock("@/components/common/page-header", () => ({ PageHeader: () => null }));
vi.mock("@/components/common/list-toolbar", () => ({ ListToolbar: () => null }));
vi.mock("@/features/team/queries/team.queries", () => ({
  listMyTeam: async () => [
    {
      id: "a",
      firstName: "Ana",
      lastName: "Cruz",
      email: "ana@example.com",
      phone: "0917 000 0000",
      avatarUrl: null,
      roleNames: "Agent",
      status: "active",
      leads: 1,
      openOpportunities: 3,
      lastLoginAt: null,
    },
    {
      id: "b",
      firstName: "Ben",
      lastName: "Reyes",
      email: "ben@example.com",
      phone: null,
      avatarUrl: null,
      roleNames: null,
      status: "suspended",
      leads: 4,
      openOpportunities: 1,
      lastLoginAt: null,
    },
  ],
}));

it("shows each team member as a card with their role, contact details and work", async () => {
  const html = renderToStaticMarkup(await MyTeamPage({ searchParams: Promise.resolve({}) }));
  expect(html).not.toContain("<table");
  expect(html).toContain("2 people");
  expect(html).toContain("Ana Cruz");
  expect(html).toContain('href="mailto:ana@example.com"');
  expect(html).toContain('href="tel:0917 000 0000"');
  expect(html).toContain("Last sign-in: Never");
  expect(html).toContain("lead");
  expect(html).toContain("3 open opportunities");
  expect(html).toContain("1 open opportunity");
  expect(html).toContain("No role");
  expect(html).toContain("Suspended");
  // No page per member, so a card is not a link.
  expect(html).not.toContain("absolute inset-0");
});
