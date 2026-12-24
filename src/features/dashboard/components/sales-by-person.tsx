import { formatMoneyShort } from "@/lib/utils/money";
import type { SellerSales } from "../lib/seller-sales";

/**
 * Each person's sales in the period as one bar, longest first, split into won and reserved, with
 * what those sales are expected to bring in and what was collected read as text beside it.
 */
export function SalesByPerson({
  rows,
  currency,
}: {
  rows: readonly SellerSales[];
  currency: string;
}) {
  if (!rows.length)
    return <p className="text-center text-[13px] text-muted-foreground">No sales yet.</p>;
  const top = Math.max(1, ...rows.map((row) => row.sales));
  return (
    <div className="grid gap-3">
      <ul aria-label="Sales by person" className="grid gap-3">
        {rows.map((row) => {
          const collected = formatMoneyShort(row.collected, currency) ?? "";
          const expected = formatMoneyShort(row.expected, currency) ?? "";
          const sales = `${row.sales.toLocaleString()} ${row.sales === 1 ? "sale" : "sales"}`;
          const split = `${row.won.toLocaleString()} won · ${row.reserved.toLocaleString()} reserved`;
          return (
            <li
              key={row.key}
              title={`${row.name}: ${sales} (${split}) · ${expected} expected · ${collected} collected`}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 @min-[34rem]:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_auto]"
            >
              <span className="truncate text-[13px] font-medium">{row.name}</span>
              <span
                aria-hidden="true"
                className="col-span-full row-start-2 h-2.5 overflow-hidden rounded-full bg-muted @min-[34rem]:col-span-1 @min-[34rem]:row-start-1 @min-[34rem]:col-start-2"
              >
                {/* One bar, split: won solid, reserved lighter. */}
                <span
                  className="flex h-full"
                  style={{ width: `${row.sales ? Math.max(3, (row.sales / top) * 100) : 0}%` }}
                >
                  {row.won > 0 && <span className="h-full bg-primary" style={{ flex: row.won }} />}
                  {row.reserved > 0 && (
                    <span className="h-full bg-primary/40" style={{ flex: row.reserved }} />
                  )}
                </span>
              </span>
              <span className="text-right tabular-nums">
                <span className="text-[13px] font-semibold">{sales}</span>
                <span className="block text-[12px] whitespace-nowrap text-muted-foreground">
                  {split}
                </span>
                <span className="block text-[12px] whitespace-nowrap text-muted-foreground">
                  {expected} expected · {collected} collected
                </span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="flex gap-4 text-[12px] text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-sm bg-primary" /> Won
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="size-2.5 rounded-sm bg-primary/40" /> Reserved
        </span>
      </p>
    </div>
  );
}
