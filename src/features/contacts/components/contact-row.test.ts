import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { ContactRow, type Contact } from "./contact-row";
import type { MenuSection } from "@/components/ui/row-actions-menu";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/components/ui/row-actions-menu", () => ({
  RowActionsMenu: ({ sections }: { sections: MenuSection[] }) =>
    createElement(
      "div",
      null,
      sections
        .flatMap((section) => section.items)
        .map((item) => createElement("a", { key: item.label, href: item.href }, item.label)),
    ),
}));

const contact: Contact = {
  id: "client",
  firstName: "Juan",
  middleName: null,
  lastName: "Dela Cruz",
  email: "juan@example.invalid",
  mobilePhone1: null,
  mobilePhone2: null,
  mobilePhone3: null,
  preferredContactMethods: [],
  employmentType: null,
  lifecycleStage: null,
  pipelineStage: null,
  stageProbability: null,
  assignedFirstName: null,
  assignedLastName: null,
  brokerFirstName: null,
  brokerLastName: null,
  approvalStatus: "approved",
  createdAt: "2026-01-01",
};

it.each([true, false])(
  "shows Documents only with requirements access (%s) and removes contact shortcuts",
  (canViewDocuments) => {
    const html = renderToStaticMarkup(
      createElement(ContactRow, { contact, canViewDocuments, canEdit: true }),
    );
    expect(html.includes('href="/contacts/client?tab=documents"')).toBe(canViewDocuments);
    expect(html).toContain("View contact");
    expect(html).toContain("Edit contact");
    expect(html).not.toContain("Email contact");
    expect(html).not.toContain("Copy email");
    expect(html).not.toContain("Copy contact code");
  },
);

const text = (html: string) => html.replace(/<[^>]+>/g, "");

it("shows an agent without a broker on the contact's row", () => {
  const html = text(
    renderToStaticMarkup(
      createElement(ContactRow, {
        contact: { ...contact, assignedFirstName: "Ana", assignedLastName: "Santos" },
      }),
    ),
  );
  expect(html).toContain("Assigned to: Ana Santos");
  expect(html).not.toContain("Team lead");
  expect(html).not.toContain("Unassigned");
});

it("distinguishes an unassigned contact from an agent without a broker", () => {
  const html = text(renderToStaticMarkup(createElement(ContactRow, { contact })));
  expect(html).toContain("Assigned to: Unassigned");
  expect(html).not.toContain("Team lead");
  expect(html).toContain("No employment set");
  expect(html).toContain("No opportunity");
});

it("shows the stage as a bar with its outcome, and marks a new contact", () => {
  const won = renderToStaticMarkup(
    createElement(ContactRow, {
      contact: {
        ...contact,
        createdAt: new Date().toISOString(),
        opportunities: [
          {
            dealId: "won",
            stage: "CTS Signed - Won",
            slug: "cts-signed",
            kind: "won",
            position: 4,
            reached: 4,
            place: "Fairfield",
          },
        ],
      },
    }),
  );
  expect(won).toContain('aria-valuenow="4"');
  expect(text(won)).toContain("CTS Signed · Won");
  // One opportunity needs no development name to tell it apart.
  expect(text(won)).not.toContain("· Fairfield");
  expect(won).toContain(">New<");
  expect(won).not.toContain("before:bg-brand-4");
});

it("shows the live opportunity with its development, noting the lost one", () => {
  const html = renderToStaticMarkup(
    createElement(ContactRow, {
      contact: {
        ...contact,
        opportunities: [
          {
            dealId: "lead",
            stage: "Leads",
            slug: "leads",
            kind: "open",
            position: 1,
            reached: 1,
            place: "Fairfield",
          },
          {
            dealId: "lost",
            stage: "Closed - Lost",
            slug: "closed-lost",
            kind: "lost",
            position: 5,
            reached: 2,
            place: "Sotera",
          },
        ],
      },
    }),
  );
  expect(html.match(/role="progressbar"/g)).toHaveLength(1);
  expect(html).toContain('aria-valuenow="1"');
  expect(text(html)).toContain("Leads · +1 lost");
  expect(text(html)).toContain("Fairfield");
  expect(text(html)).not.toContain("Sotera");
  expect(html).not.toContain(">New<");
});

it("shows the team lead under the person assigned, and none for an unassigned contact", () => {
  const led = text(
    renderToStaticMarkup(
      createElement(ContactRow, {
        contact: {
          ...contact,
          assignedFirstName: "Ana",
          assignedLastName: "Santos",
          brokerFirstName: "Mira",
          brokerLastName: "Lim",
        },
      }),
    ),
  );
  expect(led).toContain("Assigned to: Ana Santos");
  expect(led).toContain("Team lead: Mira Lim");
  const unassigned = text(
    renderToStaticMarkup(
      createElement(ContactRow, {
        contact: { ...contact, brokerFirstName: "Mira", brokerLastName: "Lim" },
      }),
    ),
  );
  expect(unassigned).toContain("Assigned to: Unassigned");
  expect(unassigned).not.toContain("Mira Lim");
});

it.each([true, false])(
  "offers Move to Opportunity on a lead only with permission (%s)",
  (allowed) => {
    const lead = {
      dealId: "deal-1",
      stage: "Leads",
      slug: "leads",
      kind: "open",
      position: 1,
      reached: 1,
      place: null,
    };
    const html = renderToStaticMarkup(
      createElement(ContactRow, {
        contact: { ...contact, opportunities: [lead] },
        canMoveToOpportunity: allowed,
      }),
    );
    expect(html.includes('href="/deals/deal-1?opportunityDraft=deal-1"')).toBe(allowed);
    // It takes Open's place, so a lead row still has one action.
    expect(html.includes(">Open<")).toBe(!allowed);
    const opportunity = renderToStaticMarkup(
      createElement(ContactRow, {
        contact: {
          ...contact,
          opportunities: [{ ...lead, stage: "Opportunity", slug: "opportunity" }],
        },
        canMoveToOpportunity: true,
      }),
    );
    expect(opportunity).not.toContain("Move to Opportunity");
  },
);
