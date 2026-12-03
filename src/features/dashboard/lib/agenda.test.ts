import { expect, it } from "vitest";
import { agendaDetail, agendaGroups, type AgendaItem } from "./agenda";

const now = new Date("2026-12-03T02:00:00Z"); // Thu 3 Dec, 10:00 in Manila
const item = (id: string, dueAt: string | null, over: Partial<AgendaItem> = {}): AgendaItem => ({
  id,
  source: "task",
  title: id,
  type: "call",
  priority: "urgent",
  dueAt: dueAt ? new Date(dueAt) : null,
  ...over,
});
const view = (groups: ReturnType<typeof agendaGroups>) =>
  groups.map((g) => [g.label, g.aside, g.items.map((i) => [i.id, i.when, i.sub])]);

it("groups the week into Overdue, Today and the next 7 days", () => {
  const groups = agendaGroups(
    [
      item("meeting", "2026-11-20T01:00:00Z"),
      item("call", "2026-12-03T06:00:00Z"),
      item("viewing", "2026-12-05T02:00:00Z", { source: "viewing" }),
      item("later", "2026-12-20T02:00:00Z"),
      item("no date", null),
    ],
    now,
  );
  expect(view(groups)).toEqual([
    ["Overdue", "1", [["meeting", "13 days late", "due 20 Nov"]]],
    ["Today", "Thu 3 Dec", [["call", "14:00", undefined]]],
    ["Next 7 days", "4–10 Dec", [["viewing", "Sat 5 Dec", "10:00"]]],
  ]);
});

it("leaves out Overdue when nothing is, and spans a month end", () => {
  const groups = agendaGroups([], new Date("2026-12-28T02:00:00Z"));
  expect(view(groups)).toEqual([
    ["Today", "Mon 28 Dec", []],
    ["Next 7 days", "29 Dec – 4 Jan", []],
  ]);
});

it("says what each item is", () => {
  expect(agendaDetail(item("a", null))).toBe("Task · Call · Urgent");
  expect(agendaDetail(item("a", null, { type: "follow_up", priority: null }))).toBe(
    "Task · Follow up",
  );
  expect(agendaDetail(item("a", null, { source: "viewing" }))).toBe("Viewing");
});
