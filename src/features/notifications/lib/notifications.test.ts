import { expect, it } from "vitest";
import {
  addDays,
  duePhrase,
  notificationKey,
  shortDate,
  sortNotifications,
  stamp,
} from "./notifications";

const today = "2026-12-02";

it("says how soon a task or payment is due, or how overdue", () => {
  expect(duePhrase("task", "2026-11-20", today)).toEqual({
    verb: "is",
    when: "12 days overdue",
    overdue: true,
  });
  expect(duePhrase("payment", "2026-12-01", today).when).toBe("1 day overdue");
  expect(duePhrase("task", today, today).when).toBe("due today");
  expect(duePhrase("task", "2026-12-03", today).when).toBe("due tomorrow");
  expect(duePhrase("payment", "2026-12-09", today).when).toBe("due in 7 days");
});

it("says when an event starts, never overdue", () => {
  expect(duePhrase("event", today, today)).toEqual({
    verb: "starts",
    when: "today",
    overdue: false,
  });
  expect(duePhrase("event", "2026-12-05", today).when).toBe("in 3 days");
});

it("stamps today's items with their time and the rest with their date", () => {
  expect(stamp({ on: today, time: "09:00" }, today)).toBe("9:00");
  expect(stamp({ on: "2026-11-25", time: "09:00" }, today)).toBe("25 Nov");
  expect(stamp({ on: today }, today)).toBe("2 Dec");
  expect(shortDate("2026-11-20")).toBe("20 Nov");
});

it("puts overdue and soonest first", () => {
  const items = [
    { key: "b", on: "2026-12-05" },
    { key: "a", on: "2026-11-30" },
    { key: "c", on: "2026-12-02" },
  ];
  expect(sortNotifications(items).map((item) => item.key)).toEqual(["a", "c", "b"]);
});

it("keys a notification by its date, so moving the date makes it new again", () => {
  expect(notificationKey("payment", "bill", "2026-12-25")).not.toBe(
    notificationKey("payment", "bill", "2027-01-25"),
  );
});

it("adds days across a month end", () => {
  expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
});
