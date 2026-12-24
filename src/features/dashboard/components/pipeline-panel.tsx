"use client";

import { useState } from "react";
import { cn } from "@/lib/utils/cn";
import { formatMoneyShort } from "@/lib/utils/money";
import { rate } from "../lib/metrics";
import type { DashboardData } from "../queries/dashboard.queries";

/**
 * The Dashboard's pipeline: open opportunities per stage as bars, then what closed, switchable
 * between this month, last month and all time.
 */
export function PipelinePanel({
  data,
  currency,
  wonLabel = "Won",
}: {
  data: DashboardData["pipeline"];
  currency: string;
  /** "Sold" when a paid reservation counts as the sale. */
  wonLabel?: string;
}) {
  const [period, setPeriod] = useState(0);
  const openTotal = data.open.reduce((sum, stage) => sum + stage.value, 0);
  const widest = Math.max(1, ...data.open.map((stage) => stage.value));
  const closed = data.periods[period];
  const closedTotal = closed.won + closed.lost;
  const winRate = rate(closed.won, closedTotal);

  return (
    <div className="-mx-4 -my-4 divide-y divide-border/60 sm:-mx-5 sm:-my-5">
      <section aria-label="Open now" className="px-4 py-4 sm:px-5">
        <div className="flex items-baseline justify-between text-[12.5px] text-muted-foreground">
          <h3>Open now</h3>
          <span className="tabular-nums">{openTotal.toLocaleString()}</span>
        </div>
        {data.open.length === 0 ? (
          <p className="mt-3 text-[13px] text-muted-foreground">No open stages.</p>
        ) : (
          <ul className="mt-2 space-y-2.5">
            {data.open.map((stage) => (
              <li
                key={stage.name}
                className="grid grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)_minmax(2.5rem,auto)] items-center gap-3"
              >
                <span className="truncate text-[14px]">{stage.name}</span>
                <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-primary/80"
                    style={{ width: `${(stage.value / widest) * 100}%` }}
                  />
                </span>
                <span className="text-right text-[14px] font-medium tabular-nums">
                  {stage.value.toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Closed" className="px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-[12.5px] text-muted-foreground tabular-nums">
            Closed · {closedTotal.toLocaleString()}
          </h3>
          <div
            role="radiogroup"
            aria-label="Closed in"
            className="inline-flex rounded-lg border border-border/70 p-0.5"
          >
            {data.periods.map((option, index) => (
              <button
                key={option.label}
                type="button"
                role="radio"
                aria-checked={period === index}
                onClick={() => setPeriod(index)}
                className={cn(
                  "h-7 rounded-md px-3 text-[12.5px] transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  period === index
                    ? "bg-primary/10 font-medium text-primary"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <div
          aria-hidden="true"
          className="mt-3 flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted"
        >
          {closed.won > 0 && (
            <span
              className="h-full bg-emerald-500"
              style={{ width: `${(closed.won / closedTotal) * 100}%` }}
            />
          )}
          {closed.lost > 0 && <span className="h-full flex-1 bg-muted-foreground/40" />}
        </div>
        <dl className="mt-4 grid grid-cols-3 divide-x divide-border/60 border-y border-border/60">
          {[
            { label: wonLabel, value: closed.won.toLocaleString(), won: true },
            { label: "Lost", value: closed.lost.toLocaleString() },
            { label: "Win rate", value: winRate === null ? "—" : `${Math.round(winRate)}%` },
          ].map((figure) => (
            <div key={figure.label} className="px-3 py-2.5 first:pl-0">
              <dt
                className={cn(
                  "text-[12.5px]",
                  figure.won ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground",
                )}
              >
                {figure.label}
              </dt>
              <dd className="mt-0.5 text-[18px] leading-tight font-semibold tabular-nums">
                {figure.value}
              </dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-[13px] text-muted-foreground">
          Value {wonLabel.toLowerCase()}{" "}
          <span className="font-semibold text-foreground tabular-nums">
            {formatMoneyShort(closed.value, currency) ?? "₱0"}
          </span>
        </p>
      </section>
    </div>
  );
}
