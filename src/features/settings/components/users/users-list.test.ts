import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { DeletedUsersTable } from "./deleted-users-table";
import { UsersTable } from "./users-table";
import type { UserRow } from "./user-types";

vi.mock("@/features/contacts", async () => import("@/features/contacts/lib/helpers"));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("../../actions/settings.actions", () => ({ setUserDeleted: vi.fn() }));
vi.mock("@/components/ui/row-actions-menu", () => ({
  RowActionsMenu: ({ ariaLabel }: { ariaLabel: string }) =>
    createElement("button", { "aria-label": ariaLabel }),
}));

const user: UserRow = {
  id: "u1",
  email: "ana@example.com",
  firstName: "Ana",
  lastName: "Cruz",
  phone: null,
  status: "active",
  lastLoginAt: null,
  avatarUrl: null,
  brokerId: null,
  dataScope: "own",
  roles: [{ id: "r1", name: "Agent", slug: "agent" }],
  documents: [],
};
const noop = () => {};

function render(currentUserId: string) {
  return renderToStaticMarkup(
    createElement(UsersTable, {
      users: [user],
      currentUserId,
      onEdit: noop,
      onViewProfile: noop,
      onDeactivate: noop,
      onReactivate: noop,
      onCopyEmail: noop,
      onCopyId: noop,
      onCopyPhone: noop,
      sortKey: "name",
      sortDir: "asc",
      onSortChange: noop,
      page: 1,
      pages: 1,
      pageSize: 10,
      onPageChange: noop,
      onPageSizeChange: noop,
    }),
  );
}

it("shows each user as a card with status, roles, contact details and access", () => {
  const html = render("someone-else");
  expect(html).not.toContain("<table");
  for (const text of ["ana@example.com", "No phone", "Agent", "Last sign-in: Never", "Edit"])
    expect(html).toContain(text);
  expect(html).toContain('aria-label="Actions for');
  expect(html).toContain('aria-label="Sort users"');
});

it("offers View profile instead of Edit on the signed-in user's own card", () => {
  const html = render("u1");
  expect(html).toContain("View profile");
  expect(html).not.toContain(">Edit<");
});

it("shows archived users as cards with Restore", () => {
  const html = renderToStaticMarkup(
    createElement(DeletedUsersTable, {
      users: [
        { id: "u2", firstName: "Ben", lastName: null, email: "ben@example.com", deletedAt: null },
      ],
    }),
  );
  expect(html).not.toContain("<table");
  expect(html).toContain("Ben");
  expect(html).toContain("Archived on an unknown date");
  expect(html).toContain("Restore");
});
