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
    createElement(TasksTable, {
      rows: [task],
      page: 1,
      pages: 1,
      total: 1,
      pageSize: 25,
      canUpdate: false,
    }),
  );
}

it("shows each task as a table row, with its creator separate from its assignee", () => {
  const html = render();
  expect(html).not.toContain("<table");
  expect(html.match(/<li\b/g)).toHaveLength(1);
  expect(html).toContain("Call the client");
  expect(html).toContain("Medium");
  expect(html).toContain("No due date");
  expect(html).toContain("Assignee: </span><span class=\"truncate\">Assigned Agent");
  expect(html).toContain("Created by: John Doe");
  expect(html).not.toContain("Created by: Assigned Agent");
  for (const heading of ["Task", "Type", "Priority", "Due", "Assignee", "Status"])
    expect(html).toContain(`<span>${heading}</span>`);
});

it("marks an overdue task red and a closed one grey", () => {
  const overdue = render({ ...row, dueAt: new Date("2020-01-01T02:00:00Z") });
  expect(overdue).toMatch(/\d+ days overdue/);
  expect(overdue).toContain("text-destructive");
  const closed = render({ ...row, status: "completed", dueAt: new Date("2020-01-01T02:00:00Z") });
  expect(closed).not.toContain("overdue");
  expect(closed).toContain("font-semibold text-muted-foreground");
});

it("fills priority bars by level and turns urgent red", () => {
  const filled = (html: string) => html.match(/bg-foreground\/80|bg-destructive/g)?.length ?? 0;
  expect(filled(render({ ...row, priority: "low" }))).toBe(1);
  expect(filled(render({ ...row, priority: "high" }))).toBe(3);
  expect(render({ ...row, priority: "urgent" })).toContain("bg-destructive");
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
