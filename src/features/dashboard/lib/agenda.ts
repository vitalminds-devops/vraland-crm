import { manilaDate } from "@/lib/utils/manila-time";

export type AgendaItem = {
  id: string;
  source: "task" | "viewing";
  title: string;
  type: string;
  priority: string | null;
  dueAt: Date | null;
};

export type AgendaGroup<T> = {
  key: "overdue" | "today" | "next";
  label: string;
  /** On the right of the group's heading: the count, the day, or the days it covers. */
  aside: string;
  /** Each item with its right-hand lines: "13 days late" over "due 20 Nov", or a time. */
  items: (T & { when: string; sub?: string })[];
};

const DAY = 86_400_000;
const manila = (options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "Asia/Manila" });
const weekdayDay = manila({ weekday: "short", day: "numeric", month: "short" });
const dayMonth = manila({ day: "numeric", month: "short" });
const dayOnly = manila({ day: "numeric" });
const time = manila({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" });

/** "4–10 Dec", or "28 Dec – 3 Jan" across a month end. */
function dayRange(from: Date, to: Date): string {
  return dayMonth.format(from).split(" ")[1] === dayMonth.format(to).split(" ")[1]
    ? `${dayOnly.format(from)}–${dayMonth.format(to)}`
    : `${dayMonth.format(from)} – ${dayMonth.format(to)}`;
}

const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY);

/**
 * The week as three groups: Overdue (only when something is), Today and the next 7 days, each
 * keeping its items' order. Items with no due date are left to the counts above.
 */
export function agendaGroups<T extends AgendaItem>(
  items: readonly T[],
  now: Date,
): AgendaGroup<T>[] {
  const today = manilaDate(now);
  const overdue: AgendaGroup<T>["items"] = [];
  const todays: AgendaGroup<T>["items"] = [];
  const next: AgendaGroup<T>["items"] = [];
  for (const item of items) {
    if (!item.dueAt) continue;
    const days = daysBetween(today, manilaDate(item.dueAt));
    if (days < 0)
      overdue.push({
        ...item,
        when: `${-days} ${days === -1 ? "day" : "days"} late`,
        sub: `due ${dayMonth.format(item.dueAt)}`,
      });
    else if (days === 0) todays.push({ ...item, when: time.format(item.dueAt) });
    else if (days <= 7)
      next.push({ ...item, when: weekdayDay.format(item.dueAt), sub: time.format(item.dueAt) });
  }
  return [
    ...(overdue.length
      ? [
          {
            key: "overdue" as const,
            label: "Overdue",
            aside: String(overdue.length),
            items: overdue,
          },
        ]
      : []),
    { key: "today", label: "Today", aside: weekdayDay.format(now), items: todays },
    {
      key: "next",
      label: "Next 7 days",
      aside: dayRange(new Date(now.getTime() + DAY), new Date(now.getTime() + 7 * DAY)),
      items: next,
    },
  ];
}

/** "Task · Call · Urgent": what the item is, for the line under its title. */
export function agendaDetail(item: AgendaItem): string {
  const cap = (value: string) => value.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
  return item.source === "viewing"
    ? "Viewing"
    : ["Task", cap(item.type), item.priority && cap(item.priority)].filter(Boolean).join(" · ");
}
