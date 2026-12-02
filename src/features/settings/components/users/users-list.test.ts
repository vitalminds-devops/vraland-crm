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

function render(currentUserId: string, users = [user]) {
  return renderToStaticMarkup(
    createElement(UsersTable, {
      users,
      currentUserId,
      onEdit: noop,
      onViewProfile: noop,
      onDeactivate: noop,
      onReactivate: noop,
      onCopyEmail: noop,
      onCopyId: noop,
      onCopyPhone: noop,
      page: 1,
      pages: 1,
      total: 1,
      pageSize: 10,
      onPageChange: noop,
      onPageSizeChange: noop,
    }),
  );
}

it("shows each user as a table row with contact details, role and access", () => {
  const html = render("someone-else");
  expect(html).not.toContain("<table");
  for (const heading of ["Name", "Email", "Phone", "Role", "Can see", "Last sign-in"])
    expect(html).toContain(`<span>${heading}</span>`);
  for (const text of ["ana@example.com", "No phone", "Agent", "Own records", "Never", ">Edit<"])
    expect(html).toContain(text);
  // Only a user who is not active carries a status badge.
  expect(html).not.toContain("Active");
  expect(html).toContain('aria-label="Actions for');
});

it("offers View profile instead of Edit on the signed-in user's own row", () => {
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

it("marks a deactivated user with a status badge", () => {
  expect(render("someone-else", [{ ...user, status: "inactive" }])).toContain("Deactivated");
});
