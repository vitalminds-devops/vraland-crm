import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { LEAD_EXPIRY_DAYS } from "@/features/deals/lib/lead-expiry";
import type { DashboardData } from "../queries/dashboard.queries";
import { EmptyList } from "./priority-list";
import { ShowMore } from "./show-more";

const dayMonth = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});

/** Red in the last 3 days, amber in the last week, grey before that. */
const urgency = (days: number) =>
  days <= 3
    ? { text: "text-red-600 dark:text-red-400", bar: "bg-red-500" }
    : days <= 7
      ? { text: "text-amber-600 dark:text-amber-400", bar: "bg-amber-500" }
      : { text: "text-foreground", bar: "bg-muted-foreground/50" };

/**
 * Every open lead, soonest to expire first: its name, where and whose, and how many days of the
 * hold are left, as a number, the date and a bar that empties as the hold runs out.
 */
export function LeadExpiryList({ items }: { items: DashboardData["leads"] }) {
  if (!items.length) return <EmptyList message="No open leads." />;

  const total = items[0]?.total ?? items.length;
  return (
    <div className="-m-4 border-t border-border/60 sm:-m-5">
      <ShowMore
        footer={
          // Only the soonest are loaded; the rest are on the pipeline.
          total > items.length && (
            <Link
              href="/pipeline"
              className="rounded-sm text-[13px] text-muted-foreground underline underline-offset-4 hover:text-foreground"
            >
              {total - items.length} more on the pipeline →
            </Link>
          )
        }
        rows={items.map((lead) => {
          // "Dela Cruz, Juan — Fairfield Heights": the name, then where.
          const [name, ...place] = lead.title.split(" — ");
          const tone = urgency(lead.daysLeft);
          return (
            <li key={lead.id} className="flex items-center justify-between gap-4 px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <Link
                  href={`/deals/${lead.id}`}
                  className="block text-[14px] font-semibold break-words text-foreground underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                >
                  {name}
                </Link>
                <p className="truncate text-[12.5px] text-muted-foreground">
                  {[place.join(" — "), lead.agentName].filter(Boolean).join(" · ") || "Unassigned"}
                </p>
              </div>
              <div className="w-32 shrink-0 text-right sm:w-40">
                <p className={cn("text-[13px] tabular-nums", tone.text)}>
                  {lead.daysLeft === 0
                    ? "Expires today"
                    : `${lead.daysLeft} ${lead.daysLeft === 1 ? "day" : "days"}`}{" "}
                  · {dayMonth.format(new Date(`${lead.expiresOn}T00:00:00Z`))}
                </p>
                <span
                  aria-hidden="true"
                  className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-muted"
                >
                  <span
                    className={cn("block h-full rounded-full", tone.bar)}
                    style={{
                      width: `${Math.max(lead.daysLeft ? 4 : 0, (lead.daysLeft / LEAD_EXPIRY_DAYS) * 100)}%`,
                    }}
                  />
                </span>
              </div>
            </li>
          );
        })}
      />
    </div>
  );
}
