/** How many days ahead a due payment, task or event starts to show in the bell. */
export const NOTICE_DAYS = 7;
/** The most the bell lists; the rest wait until earlier ones are dealt with. */
export const MAX_NOTIFICATIONS = 50;
/** How many the bell's menu shows; View all opens the rest. */
export const MENU_NOTIFICATIONS = 6;

export type NotificationKind = "payment" | "task" | "event";

export type NotificationItem = {
  /** Stable per thing and date: re-dating it makes it new (unread) again. */
  key: string;
  kind: NotificationKind;
  /** Bold at the start of the sentence: the task, the event, or the contact who owes. */
  subject: string;
  /** Between the subject and how soon it's due, such as the amount owed. */
  lead?: string;
  /** The second line: what it is and where it comes from. */
  detail: string;
  href: string;
  /** The Manila date it is due or starts, yyyy-MM-dd. */
  on: string;
  /** Its Manila time, HH:mm, when it has one. */
  time?: string;
  read: boolean;
};

export const notificationKey = (kind: NotificationKind, id: string, on: string) =>
  `${kind}:${id}:${on}`;

/** Overdue first, then soonest, so what needs action leads. */
export function sortNotifications<T extends Pick<NotificationItem, "on" | "key">>(items: T[]): T[] {
  return [...items].sort((a, b) => a.on.localeCompare(b.on) || a.key.localeCompare(b.key));
}

const daysFrom = (on: string, today: string) =>
  Math.round((Date.parse(on) - Date.parse(today)) / 86_400_000);
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/**
 * How soon it's due, as the end of the sentence: "is 12 days overdue", "is due tomorrow",
 * "starts in 3 days". Events start rather than fall due, and are never overdue.
 */
export function duePhrase(
  kind: NotificationKind,
  on: string,
  today: string,
): { verb: string; when: string; overdue: boolean } {
  const days = daysFrom(on, today);
  if (kind === "event")
    return {
      verb: "starts",
      when: days <= 0 ? "today" : days === 1 ? "tomorrow" : `in ${plural(days, "day")}`,
      overdue: false,
    };
  if (days < 0) return { verb: "is", when: `${plural(-days, "day")} overdue`, overdue: true };
  return {
    verb: "is",
    when: days === 0 ? "due today" : days === 1 ? "due tomorrow" : `due in ${plural(days, "day")}`,
    overdue: false,
  };
}

/** "20 Nov", from a yyyy-MM-dd date. */
export const shortDate = (on: string) =>
  new Date(`${on}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

/** The corner stamp: the time for something today, otherwise its date. */
export const stamp = (item: Pick<NotificationItem, "on" | "time">, today: string) =>
  item.on === today && item.time ? item.time.replace(/^0/, "") : shortDate(item.on);

/** The Manila date `days` after `date` (both yyyy-MM-dd). */
export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
}
