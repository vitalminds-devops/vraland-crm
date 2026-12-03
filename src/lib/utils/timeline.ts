/** How many entries a timeline shows before "Show N earlier". */
export const TIMELINE_VISIBLE = 6;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const dayFormat = (withYear: boolean) =>
  new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "2-digit" as const } : {}),
    timeZone: "Asia/Manila",
  });
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
  timeZone: "Asia/Manila",
});
const yearFormat = new Intl.DateTimeFormat("en-GB", { year: "numeric", timeZone: "Asia/Manila" });

/** "2 Dec", or "2 Dec 25" outside `now`'s year, in Manila time. */
export function timelineDay(at: Date | string, now = new Date()): string {
  const date = new Date(at);
  return dayFormat(yearFormat.format(date) !== yearFormat.format(now)).format(date);
}

/** "14:01", in Manila time. */
export const timelineTime = (at: Date | string) => timeFormat.format(new Date(at));

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** How long something lasted, roughly: "under a minute", "5 minutes", "3 hours", "4 days". */
export function durationLabel(ms: number): string {
  if (ms < MINUTE) return "under a minute";
  if (ms < HOUR) return plural(Math.floor(ms / MINUTE), "minute");
  if (ms < DAY) return plural(Math.floor(ms / HOUR), "hour");
  return plural(Math.floor(ms / DAY), "day");
}
