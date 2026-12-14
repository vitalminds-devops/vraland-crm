"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils/cn";
import { LEAD_EXPIRY_DAYS } from "@/features/deals/lib/lead-expiry";
import type { DashboardData } from "../queries/dashboard.queries";
import { EmptyList } from "./priority-list";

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
 * hold are left, as a number, the date and a bar that empties as the hold runs out. A search
 * narrows it, and the list scrolls inside the panel so the Dashboard keeps its height.
 */
export function LeadExpiryList({ items }: { items: DashboardData["leads"] }) {
  const [query, setQuery] = useState("");
  if (!items.length) return <EmptyList message="No open leads." />;

  const total = items[0]?.total ?? items.length;
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const shown = items.filter((lead) => {
    const text = `${lead.title} ${lead.agentName ?? ""}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
  return (
    <div className="-m-4 border-t border-border/60 sm:-m-5">
      <div className="relative border-b border-border/60 px-4 py-2.5 sm:px-5">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-7 size-4 -translate-y-1/2 text-muted-foreground sm:left-8"
        />
        <Input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search name, property or agent"
          aria-label="Search leads"
          className="h-9 pl-9 text-[13px]"
        />
      </div>
      {shown.length ? (
        <ul className="max-h-[18rem] divide-y divide-border/60 overflow-y-auto overscroll-contain">
          {shown.map((lead) => {
            // "Dela Cruz, Juan — Fairfield Heights": the name, then where.
            const [name, ...place] = lead.title.split(" — ");
            const tone = urgency(lead.daysLeft);
            return (
              <li
                key={lead.id}
                className="flex items-center justify-between gap-4 px-4 py-3 sm:px-5"
              >
                <div className="min-w-0">
                  <Link
                    href={`/deals/${lead.id}`}
                    className="block text-[14px] font-semibold break-words text-foreground underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                  >
                    {name}
                  </Link>
                  <p className="truncate text-[12.5px] text-muted-foreground">
                    {[place.join(" — "), lead.agentName].filter(Boolean).join(" · ") ||
                      "Unassigned"}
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
        </ul>
      ) : (
        <p className="px-5 py-8 text-center text-[13px] text-muted-foreground">
          No leads match.
          {/* Only the soonest are loaded here; the list searches every one. */}
          {total > items.length && (
            <>
              {" "}
              <Link
                href={`/pipeline/list?${new URLSearchParams({ search: query.trim() })}`}
                className="rounded-sm underline underline-offset-4 hover:text-foreground"
              >
                Search the pipeline →
              </Link>
            </>
          )}
        </p>
      )}
      {/* Only the soonest are loaded; the rest are on the pipeline. */}
      {total > items.length && (
        <div className="border-t border-border/60 py-2.5 text-center">
          <Link
            href="/pipeline"
            className="rounded-sm text-[13px] text-muted-foreground underline underline-offset-4 hover:text-foreground"
          >
            {total - items.length} more on the pipeline →
          </Link>
        </div>
      )}
    </div>
  );
}
