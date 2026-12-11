import { formatMoneyShort } from "@/lib/utils/money";
import type { SellerSales } from "../lib/seller-sales";

/**
 * Each person's sales in the period as a bar, longest first, with what they collected beside it.
 * One measure on one scale (the sales), so the bars compare at a glance; the amount collected is
 * read as text, never as a second axis.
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
    <ul aria-label="Sales by person" className="grid gap-3">
      {rows.map((row) => {
        const collected = formatMoneyShort(row.collected, currency) ?? "";
        const sales = `${row.sales.toLocaleString()} ${row.sales === 1 ? "sale" : "sales"}`;
        return (
          <li
            key={row.key}
            title={`${row.name}: ${sales} · ${collected} collected`}
            className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 @min-[34rem]:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_7.5rem]"
          >
            <span className="truncate text-[13px] font-medium">{row.name}</span>
            <span
              aria-hidden="true"
              className="col-span-full row-start-2 h-2.5 overflow-hidden rounded-full bg-muted @min-[34rem]:col-span-1 @min-[34rem]:row-start-1 @min-[34rem]:col-start-2"
            >
              <span
                className="block h-full rounded-full bg-primary"
                style={{
                  width: `${row.sales ? Math.max(3, (row.sales / top) * 100) : 0}%`,
                }}
              />
            </span>
            <span className="text-right tabular-nums">
              <span className="text-[13px] font-semibold">{sales}</span>
              <span className="block text-[12px] text-muted-foreground">{collected} collected</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
