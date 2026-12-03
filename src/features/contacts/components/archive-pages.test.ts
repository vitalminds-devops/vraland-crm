import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import ArchivedContactsPage from "../../../../app/(crm)/contacts/archive/page";
import ArchivedPropertiesPage from "../../../../app/(crm)/properties/archive/page";

vi.mock("@/lib/permissions/authorization", () => ({ requirePagePermission: async () => ({}) }));
vi.mock("@/components/common/page-header", () => ({ PageHeader: () => null }));
vi.mock("@/components/common/back-button", () => ({ BackButton: () => null }));
vi.mock("@/components/common/filter-form", () => ({
  FilterForm: ({ children }: { children: ReactNode }) => createElement("form", null, children),
}));
vi.mock("@/features/contacts", async () => ({
  ...(await import("@/features/contacts/lib/helpers")),
  LifecycleBadge: () => createElement("span", null, "Active"),
  RestoreContactButton: () => createElement("button", null, "Restore contact"),
}));
vi.mock("@/features/properties", () => ({
  label: (value: string) => value.replace(/^./, (c) => c.toUpperCase()),
  RestorePropertyButton: () => createElement("button", null, "Restore property"),
}));
vi.mock("@/features/contacts/queries/contact.queries", () => ({
  listRestoreAgents: async () => [],
  listArchivedContacts: async () => ({
    rows: [
      {
        id: "c1",
        firstName: "Maria",
        middleName: null,
        lastName: "Santos",
        contactCode: "CON-1",
        email: null,
        lifecycleStage: "active_client",
        assignedFirstName: null,
        assignedLastName: null,
        deletedAt: new Date("2026-11-20T02:00:00Z"),
        expiredAt: null,
      },
      {
        id: "c2",
        firstName: "Old",
        middleName: null,
        lastName: "Lead",
        contactCode: "CON-2",
        email: "old@example.com",
        lifecycleStage: "active_client",
        assignedFirstName: "Ana",
        assignedLastName: "Cruz",
        deletedAt: null,
        expiredAt: new Date("2026-11-01T02:00:00Z"),
      },
    ],
    total: 2,
    pages: 1,
  }),
}));
vi.mock("@/features/properties/queries/property.queries", () => ({
  listArchivedProperties: async () => ({
    rows: [
      {
        id: "p1",
        title: "Pavilion",
        code: "PROP-1",
        type: "condominium",
        city: null,
        province: null,
        archivedAt: null,
      },
    ],
    total: 1,
    pages: 1,
  }),
}));

it("shows archived contacts as cards, with Restore or Expired", async () => {
  const html = renderToStaticMarkup(
    await ArchivedContactsPage({ searchParams: Promise.resolve({}) }),
  );
  expect(html).not.toContain("<table");
  for (const text of [
    "CON-1",
    "No email",
    "Assigned to: Unassigned",
    "Archived Nov 20, 2026",
    "Assigned to: Ana Cruz",
    "Archived on an unknown date",
    "Restore contact",
    "Expired",
    "Showing 2 of 2 archived contacts",
  ])
    expect(html).toContain(text);
  expect(html.match(/Restore contact/g)).toHaveLength(1);
});

it("shows archived properties as cards with their type, location and Restore", async () => {
  const html = renderToStaticMarkup(
    await ArchivedPropertiesPage({ searchParams: Promise.resolve({}) }),
  );
  expect(html).not.toContain("<table");
  for (const text of [
    "Pavilion",
    "PROP-1",
    "Condominium",
    "No location",
    "Archived on an unknown date",
    "Restore property",
    "Showing 1 of 1 archived property",
  ])
    expect(html).toContain(text);
});
