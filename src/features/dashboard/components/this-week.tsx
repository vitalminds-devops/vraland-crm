import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { AGENDA_LIMIT } from "../lib/dashboard-shaping";
import { agendaDetail, agendaGroups } from "../lib/agenda";
import type { DashboardData } from "../queries/dashboard.queries";

/**
 * The dashboard's week: task counts in one strip, then an agenda of what's overdue, today and
 * the next days. Either part is left out when the viewer can't see it.
 */
export function ThisWeek({
  items,
  load,
  now,
}: {
  /** Tasks and viewings due soon; null without permission to see them. */
  items: DashboardData["priorities"] | null;
  /** Task counts; null without permission to see them. */
  load: DashboardData["taskLoad"] | null;
  now: Date;
}) {
  const counts = load && [
    { label: "Overdue", value: load.overdue, attention: load.overdue > 0 },
    { label: "Today", value: load.dueToday },
    { label: "Next 7 days", value: load.thisWeek },
    { label: "No due date", value: load.unscheduled },
    { label: "Done this week", value: load.completedThisWeek },
  ];

  return (
    <div className="-mx-4 -my-4 sm:-mx-5 sm:-my-5">
      {counts && (
        // Each count draws its left and top line; the row is pulled 1px up and left so only the
        // lines between counts show, and counts stretch to fill every row (no empty cells).
        <div className="overflow-hidden border-y border-border/60">
          <dl className="-mt-px -ml-px flex flex-wrap">
            {counts.map((count) => (
              <div
                key={count.label}
                className="min-w-0 flex-[1_1_8rem] border-t border-l border-border/60 px-4 py-3 sm:px-5"
              >
                <dt
                  className={cn(
                    "text-[12.5px]",
                    count.attention ? "text-red-600 dark:text-red-400" : "text-muted-foreground",
                  )}
                >
                  {count.label}
                </dt>
                <dd
                  className={cn(
                    "mt-0.5 text-[18px] leading-tight font-semibold tabular-nums",
                    count.attention ? "text-red-600 dark:text-red-400" : "text-foreground",
                  )}
                >
                  {count.value.toLocaleString()}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {items && (
        <div className="divide-y divide-border/60 px-4 sm:px-5">
          {agendaGroups(items, now).map((group) => {
            const late = group.key === "overdue";
            const red = "text-red-600 dark:text-red-400";
            return (
              <section key={group.key} aria-label={group.label} className="py-3.5">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className={cn("text-[14px] font-semibold", late && red)}>{group.label}</h3>
                  <span
                    className={cn(
                      "text-[12.5px] tabular-nums",
                      late ? red : "text-muted-foreground",
                    )}
                  >
                    {group.aside}
                  </span>
                </div>
                {group.items.length === 0 ? (
                  <p className="mt-2 text-[13px] text-muted-foreground">Nothing scheduled</p>
                ) : (
                  <ul className="mt-1">
                    {group.items.map((item) => (
                      <li
                        key={`${item.source}-${item.id}`}
                        className="flex items-start justify-between gap-4 py-1.5"
                      >
                        <div className="min-w-0">
                          <p className="text-[14px] font-semibold break-words text-foreground">
                            {item.title}
                          </p>
                          <p className="truncate text-[12.5px] text-muted-foreground">
                            {agendaDetail(item)}
                          </p>
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <p className={cn("text-[13px]", late ? red : "text-foreground")}>
                            {item.when}
                          </p>
                          {item.sub && (
                            <p className="text-[12.5px] text-muted-foreground">{item.sub}</p>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
      {/* The agenda keeps to the 8 most pressing; the rest are on Tasks and Calendar. */}
      {items && items.length >= AGENDA_LIMIT && (
        <p className="border-t border-border/60 py-2.5 text-center">
          <Link
            href="/tasks"
            className="rounded-sm text-[13px] text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            More in Tasks →
          </Link>
        </p>
      )}
    </div>
  );
}
