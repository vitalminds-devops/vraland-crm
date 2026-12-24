import { cn } from "@/lib/utils/cn";
import { formatMoneyShort } from "@/lib/utils/money";
import { chartTop } from "../lib/dashboard-shaping";

/** revenueSeries ends with this month and the 5 after it. */
const AHEAD = 5;

/**
 * Won sale value for the months behind, and the probability-weighted forecast for the months
 * ahead, as bars around a "today" line. Sale value only: payments are elsewhere.
 */
export function SalesByMonth({
  data,
  currency,
  saleLabel = "Won",
  totals,
}: {
  data: { month: string; closedSales: number; paid: number; forecast: number }[];
  currency: string;
  /** "Sold" when the sale counts from the paid reservation. */
  saleLabel?: string;
  /** All-time sold and paid; the chart itself may draw fewer months. */
  totals?: { sold: number; paid: number };
}) {
  const money = (value: number) => formatMoneyShort(value, currency) ?? "";
  const CURRENT = data.length - AHEAD - 1;
  const won =
    totals?.sold ?? data.slice(0, CURRENT + 1).reduce((sum, point) => sum + point.closedSales, 0);
  const paid =
    totals?.paid ?? data.slice(0, CURRENT + 1).reduce((sum, point) => sum + point.paid, 0);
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
  // With nothing won or forecast, the axis has no scale to show.
  const empty = data.every((point) => !point.closedSales && !point.forecast);

  return (
    <div className="space-y-5">
      <dl className="flex flex-wrap gap-x-12 gap-y-3">
        <div>
          <dt className="text-[12.5px] text-muted-foreground">{saleLabel} · all time</dt>
          <dd className="mt-0.5 text-[18px] leading-tight font-semibold tabular-nums">
            {money(won)}
          </dd>
          <dd className="text-[12px] text-muted-foreground">Bill totals, as Expected</dd>
        </div>
        <div>
          <dt className="text-[12.5px] text-muted-foreground">Paid on those sales</dt>
          <dd className="mt-0.5 text-[18px] leading-tight font-semibold tabular-nums">
            {money(paid)}
          </dd>
        </div>
        <div>
          <dt className="text-[12.5px] text-muted-foreground">Forecast · next 6 months</dt>
          <dd
            className={cn(
              "mt-0.5 text-[18px] leading-tight font-semibold tabular-nums",
              !ahead && "text-muted-foreground",
            )}
          >
            {money(ahead)}
          </dd>
        </div>
      </dl>

      <figure
        aria-label="Sales by month"
        className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-2"
      >
        {/* Axis: the top, half way and zero. */}
        <div
          aria-hidden="true"
          className="relative h-56 text-right text-[11px] text-muted-foreground tabular-nums"
        >
          {(empty ? [0] : [1, 0.5, 0]).map((share) => (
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
          {empty && (
            <p className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center text-[13px] text-muted-foreground">
              No sales won or forecast yet.
            </p>
          )}
          <ol className="relative flex h-full items-end gap-1 @min-[30rem]:gap-1.5 @min-[36rem]:gap-2.5">
            {data.map((point, index) => {
              const past = index <= CURRENT;
              const forecast = index >= CURRENT ? point.forecast : 0;
              const wonValue = past ? point.closedSales : 0;
              const paidValue = past ? point.paid : 0;
              const label = [
                wonValue > 0 && `${saleLabel.toLowerCase()} ${money(wonValue)}`,
                paidValue > 0 && `paid ${money(paidValue)}`,
                forecast > 0 && `forecast ${money(forecast)}`,
              ]
                .filter(Boolean)
                .join(", ");
              return (
                <li
                  key={point.month}
                  aria-label={`${point.month}: ${label || "none"}`}
                  className={cn(
                    "relative flex h-full flex-1 items-end gap-0.5",
                    // The line between this month and the ones ahead marks today.
                    index === CURRENT &&
                      "after:absolute after:-top-2 after:-right-1 after:bottom-0 after:w-px after:bg-foreground/40 @min-[36rem]:after:-right-1.5",
                  )}
                >
                  <div className="flex h-full flex-1 flex-col justify-end">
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
                  </div>
                  {/* Beside the sale: what its buyers have paid so far. */}
                  {/* Its amount on top: next to a sale's full value the bar itself can be a sliver. */}
                  {paidValue > 0 && (
                    <span className="flex w-1/3 flex-col items-center justify-end">
                      <span className="mb-0.5 hidden text-[10px] font-semibold whitespace-nowrap text-emerald-700 tabular-nums @min-[36rem]:block dark:text-emerald-400">
                        {money(paidValue).replace(/^[^\d]+/, "")}
                      </span>
                      <span
                        className="block w-full min-h-1 rounded-t-sm bg-emerald-500/80"
                        style={{ height: height(paidValue) }}
                      />
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
        <span />
        <ol
          aria-hidden="true"
          className="mt-2 flex gap-1 @min-[30rem]:gap-1.5 @min-[36rem]:gap-2.5"
        >
          {data.map((point, index) => (
            <li
              key={point.month}
              className={cn(
                "flex-1 text-center text-[12px]",
                index === CURRENT ? "font-semibold text-foreground" : "text-muted-foreground",
              )}
            >
              {/* Twelve months fit a phone as initials: J A S O N D. */}
              <span className="@min-[30rem]:hidden">{point.month.slice(0, 1)}</span>
              <span className="hidden @min-[30rem]:inline">{point.month.slice(0, 3)}</span>
            </li>
          ))}
        </ol>
      </figure>

      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[12.5px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="size-3 rounded-sm bg-primary" /> {saleLabel}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="size-3 rounded-sm bg-emerald-500/80" /> Paid so far
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="size-3 rounded-sm border border-dashed border-primary/70"
          />
          {/* A phone keeps the legend on one line; the figure above already says Forecast. */}
          <span>
            Forecast<span className="@max-[30rem]:hidden"> (weighted by close chance)</span>
          </span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-3.5 w-px bg-foreground/40" /> today
        </span>
      </div>
    </div>
  );
}
