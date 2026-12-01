import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { TasksTable, type TaskRow } from "./tasks-table";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/tasks",
}));
vi.mock("@/features/contacts", async () => import("@/features/contacts/lib/helpers"));
vi.mock("./task-form", () => ({ TaskForm: () => null }));
vi.mock("./task-status", () => ({ TaskStatus: () => null }));

const row: TaskRow = {
  id: "task",
  title: "Call the client",
  description: null,
  taskType: "call",
  priority: "medium",
  status: "todo",
  dueAt: null,
  reminderAt: null,
  assignedUserId: "agent",
  assignedFirstName: "Assigned",
  assignedLastName: "Agent",
  creatorFirstName: "John",
  creatorLastName: "Doe",
  contactId: null,
  contactFirstName: null,
  contactMiddleName: null,
  contactLastName: null,
  propertyId: null,
  propertyTitle: null,
  dealId: null,
  dealTitle: null,
};

function render(task = row) {
  return renderToStaticMarkup(
    createElement(TasksTable, { rows: [task], page: 1, pages: 1, pageSize: 25, canUpdate: false }),
  );
}

it("shows each task as a card, with its creator separate from its assignee", () => {
  const html = render();
  expect(html).not.toContain("<table");
  expect(html.match(/<li\b/g)).toHaveLength(1);
  expect(html).toContain("Call the client");
  expect(html).toContain("Medium");
  expect(html).toContain("No due date");
  expect(html).toContain("Assignee: Assigned Agent");
  expect(html).toContain("Created by: John Doe");
  expect(html).not.toContain("Created by: Assigned Agent");
  // A task has no page of its own, so the card is not a link.
  expect(html).not.toContain("absolute inset-0");
  expect(html).toContain('aria-label="Sort tasks"');
});

it("marks an overdue task red and a closed one grey", () => {
  const overdue = render({ ...row, dueAt: new Date("2020-01-01T02:00:00Z") });
  expect(overdue).toContain("Overdue by");
  expect(overdue).toContain("text-red-700");
  const closed = render({ ...row, status: "completed", dueAt: new Date("2020-01-01T02:00:00Z") });
  expect(closed).not.toContain("Overdue by");
  expect(closed).toContain("bg-muted/50 text-muted-foreground");
});

it("keeps the creator visible after reassignment", () => {
  expect(
    render({ ...row, assignedUserId: "another-agent", assignedFirstName: "Another" }),
  ).toContain("Created by: John Doe");
});

it("handles a missing creator without crediting the assignee", () => {
  expect(render({ ...row, creatorFirstName: null, creatorLastName: null })).toContain(
    "Created by: Unknown user",
  );
});
