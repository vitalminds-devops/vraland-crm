import { cn } from "@/lib/utils/cn";
import { formatMoneyShort } from "@/lib/utils/money";
import { chartTop } from "../lib/dashboard-shaping";

/** The series' month this is, from revenueSeries: 5 before, then this one, then 5 after. */
const CURRENT = 5;

/**
 * Won sale value for the months behind, and the probability-weighted forecast for the months
 * ahead, as bars around a "today" line. Sale value only: payments are elsewhere.
 */
export function SalesByMonth({
  data,
  currency,
}: {
  data: { month: string; closedSales: number; forecast: number }[];
  currency: string;
}) {
  const money = (value: number) => formatMoneyShort(value, currency) ?? "";
  const won = data.slice(0, CURRENT + 1).reduce((sum, point) => sum + point.closedSales, 0);
  const ahead = data.slice(CURRENT).reduce((sum, point) => sum + point.forecast, 0);
  const top = chartTop(
    Math.max(
      ...data.map(
        (point, index) =>
          (index <= CURRENT ? point.closedSales : 0) + (index >= CURRENT ? point.forecast : 0),
      ),
    ),
  );
  const height = (value: number) => `${(value / top) * 100}%`;

  return (
    <div className="space-y-5">
      <dl className="flex flex-wrap gap-x-12 gap-y-3">
        <div>
          <dt className="text-[12.5px] text-muted-foreground">Won · last 6 months</dt>
          <dd className="mt-0.5 text-[22px] leading-tight font-semibold tabular-nums">
            {money(won)}
          </dd>
        </div>
        <div>
          <dt className="text-[12.5px] text-muted-foreground">Forecast · next 6 months</dt>
          <dd
            className={cn(
              "mt-0.5 text-[22px] leading-tight font-semibold tabular-nums",
              !ahead && "text-muted-foreground",
            )}
          >
            {money(ahead)}
          </dd>
        </div>
      </dl>

      <figure
        aria-label="Sales by month"
        className="grid grid-cols-[3.25rem_minmax(0,1fr)] gap-x-2"
      >
        {/* Axis: the top, half way and zero. */}
        <div
          aria-hidden="true"
          className="relative h-56 text-right text-[11px] text-muted-foreground tabular-nums"
        >
          {[1, 0.5, 0].map((share) => (
            <span
              key={share}
              className="absolute right-0 -translate-y-1/2"
              style={{ top: `${(1 - share) * 100}%` }}
            >
              {money(top * share)}
            </span>
          ))}
        </div>
        <div className="relative h-56">
          {[0, 0.5, 1].map((share) => (
            <span
              key={share}
              aria-hidden="true"
              className="absolute inset-x-0 border-t border-border/50"
              style={{ top: `${share * 100}%` }}
            />
          ))}
          <ol className="relative flex h-full items-end gap-1.5 @min-[36rem]:gap-2.5">
            {data.map((point, index) => {
              const past = index <= CURRENT;
              const forecast = index >= CURRENT ? point.forecast : 0;
              const wonValue = past ? point.closedSales : 0;
              const label = [
                wonValue > 0 && `won ${money(wonValue)}`,
                forecast > 0 && `forecast ${money(forecast)}`,
              ]
                .filter(Boolean)
                .join(", ");
              return (
                <li
                  key={point.month}
                  aria-label={`${point.month}: ${label || "none"}`}
                  className={cn(
                    "relative flex h-full flex-1 flex-col justify-end",
                    // The line between this month and the ones ahead marks today.
                    index === CURRENT &&
                      "after:absolute after:-top-2 after:-right-1 after:bottom-0 after:w-px after:bg-foreground/40 @min-[36rem]:after:-right-1.5",
                  )}
                >
                  {wonValue + forecast > 0 && (
                    <span className="mb-1 hidden text-center text-[11px] font-semibold tabular-nums @min-[36rem]:block">
                      {money(wonValue + forecast).replace(/^[^\d]+/, "")}
                    </span>
                  )}
                  {forecast > 0 && (
                    <span
                      className="block rounded-t-sm border border-b-0 border-dashed border-primary/70 bg-primary/5"
                      style={{ height: height(forecast) }}
                    />
                  )}
                  {wonValue > 0 && (
                    <span
                      className={cn("block bg-primary", !forecast && "rounded-t-sm")}
                      style={{ height: height(wonValue) }}
                    />
                  )}
                  {/* A baseline keeps empty months visible: solid behind, dashed ahead. */}
                  {wonValue + forecast === 0 && (
                    <span
                      className={cn(
                        "block h-0.5",
                        past ? "bg-border" : "border-t border-dashed border-muted-foreground/50",
                      )}
                    />
                  )}
                </li>
              );
            })}
          </ol>
        </div>
        <span />
        <ol aria-hidden="true" className="mt-2 flex gap-1.5 @min-[36rem]:gap-2.5">
          {data.map((point, index) => (
            <li
              key={point.month}
              className={cn(
                "flex-1 text-center text-[12px]",
                index === CURRENT ? "font-semibold text-foreground" : "text-muted-foreground",
              )}
            >
              {point.month.slice(0, 3)}
            </li>
          ))}
        </ol>
      </figure>

      <div className="flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-muted-foreground">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="size-3 rounded-sm bg-primary" /> Won
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="size-3 rounded-sm border border-dashed border-primary/70"
            />
            Forecast (weighted by close chance)
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3.5 w-px bg-foreground/40" /> today
        </span>
      </div>
    </div>
  );
}
