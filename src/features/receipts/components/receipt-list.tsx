import Link from "next/link";
import { Download } from "lucide-react";
import { ListToolbar } from "@/components/common/list-toolbar";
import { buttonVariants } from "@/components/ui/button";
import { calendarDate, peso } from "@/features/billing/lib/format";
import { receiptNumber } from "../lib/receipt";
import type { listReceiptRows } from "../queries/receipt.queries";

const grid =
  "sm:grid sm:grid-cols-[6.5rem_minmax(0,1.3fr)_minmax(0,1.4fr)_8rem_2.5rem] sm:items-center sm:gap-4";

/**
 * Paperwork's ARs, newest first: AR no., buyer and date, unit and amount, each opening the AR
 * with a download beside it.
 */
export function ReceiptList({
  rows,
  search,
}: {
  rows: Awaited<ReturnType<typeof listReceiptRows>>;
  search: string | undefined;
}) {
  const total = rows[0]?.total ?? 0;
  return (
    <section className="overflow-hidden rounded-xl border border-border/60 bg-card">
      <div className="border-b border-border/40 p-4">
        <ListToolbar
          keep={{ tab: "ar" }}
          search={{
            value: search,
            label: "Search ARs",
            placeholder: "Search by buyer, AR no. or unit",
          }}
        />
      </div>
      {rows.length ? (
        <>
          <div
            aria-hidden="true"
            className={`${grid} hidden border-b border-border/40 px-4 py-2 text-[12px] text-muted-foreground`}
          >
            <span>AR no.</span>
            <span>Buyer</span>
            <span>Unit</span>
            <span className="text-right">Amount ₱</span>
          </div>
          <ul className="divide-y divide-border/40">
            {rows.map((row) => {
              const unit = [row.units, row.parking, row.tower].filter(Boolean).join(" · ");
              return (
                <li
                  key={row.id}
                  className={`${grid} relative grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 px-4 py-3 hover:bg-muted/30`}
                >
                  <Link
                    href={`/paperwork/receipts/${row.id}`}
                    aria-label={`Open ${receiptNumber(row.number)} for ${row.buyerName}`}
                    className="absolute inset-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  />
                  <span className="font-mono text-[13px] text-muted-foreground sm:text-foreground">
                    {receiptNumber(row.number)}
                    {row.voided && (
                      <span className="ml-2 font-sans text-[12px] text-red-700 dark:text-red-400">
                        Voided
                      </span>
                    )}
                  </span>
                  <span className="col-start-1 min-w-0">
                    <span className="block truncate text-[14px] font-semibold">
                      {row.buyerName}
                    </span>
                    <span className="block text-[12.5px] text-muted-foreground">
                      {calendarDate(row.paidOn)}
                    </span>
                  </span>
                  <span className="col-start-1 min-w-0 truncate text-[13px] sm:text-[14px]">
                    {unit || <span className="text-muted-foreground">Not chosen</span>}
                  </span>
                  <span
                    className={`col-start-2 row-start-1 text-right font-mono text-[13px] font-semibold tabular-nums sm:col-start-auto sm:row-start-auto ${row.voided ? "text-muted-foreground line-through" : ""}`}
                  >
                    {peso(row.amount).replace("₱", "")}
                  </span>
                  <a
                    href={`/api/receipts/${row.id}`}
                    download
                    aria-label={`Download ${receiptNumber(row.number)}`}
                    title="Download AR"
                    className={buttonVariants({
                      variant: "secondary",
                      size: "sm",
                      className:
                        "relative z-10 col-start-2 row-span-2 size-9 justify-self-end p-0 sm:col-start-auto sm:row-span-1",
                    })}
                  >
                    <Download aria-hidden="true" className="size-4" />
                  </a>
                </li>
              );
            })}
          </ul>
          {total > rows.length && (
            <p className="border-t border-border/40 py-2.5 text-center text-[12.5px] text-muted-foreground">
              Showing {rows.length} of {total.toLocaleString()}. Search to find others.
            </p>
          )}
        </>
      ) : (
        <p className="px-4 py-8 text-center text-[13px] text-muted-foreground">
          {search ? "No ARs match." : "No ARs yet. Start one with New AR."}
        </p>
      )}
    </section>
  );
}
