import Link from "next/link";
import { Download } from "lucide-react";
import { ListToolbar } from "@/components/common/list-toolbar";
import { buttonVariants } from "@/components/ui/button";
import { calendarDate, peso } from "@/features/billing/lib/format";
import { paymentClassificationLabels } from "@/features/billing/schemas/billing.schema";
import { receiptNumber } from "../lib/receipt";
import type { listPaymentReceipts } from "../queries/payment-receipt.queries";

/** The columns on wider screens: AR no., Buyer, Paid for, Amount and the download, under their headings. */
const columns =
  "sm:grid-cols-[6.5rem_minmax(0,1.2fr)_minmax(0,1.5fr)_8rem_2.25rem] sm:items-center sm:gap-x-4";

/**
 * Paperwork's ARs or LOIs, one per payment (`doc`), newest first: AR no., buyer and date, the line
 * paid for and amount, each opening the document with a download beside it.
 */
export function ReceiptList({
  rows,
  search,
  doc = "ar",
}: {
  rows: Awaited<ReturnType<typeof listPaymentReceipts>>;
  search: string | undefined;
  doc?: "ar" | "loi";
}) {
  const name = doc === "loi" ? "LOI" : "AR";
  const total = rows[0]?.total ?? 0;
  return (
    <section className="overflow-hidden rounded-xl border border-border/60 bg-card">
      <div className="border-b border-border/40 p-4">
        <ListToolbar
          keep={{ tab: doc }}
          search={{
            value: search,
            label: `Search ${name}s`,
            placeholder: "Search by buyer, AR no. or unit",
          }}
        />
      </div>
      {rows.length ? (
        <>
          <div
            aria-hidden="true"
            className={`${columns} hidden border-b border-border/40 px-4 py-2 text-[12px] text-muted-foreground sm:grid`}
          >
            <span>AR no.</span>
            <span>Buyer</span>
            <span>Paid for</span>
            <span className="text-right">Amount ₱</span>
          </div>
          <ul className="divide-y divide-border/40">
            {rows.map((row) => {
              const type =
                paymentClassificationLabels[
                  row.classification as keyof typeof paymentClassificationLabels
                ] ?? row.classification;
              return (
                <li
                  key={row.id}
                  // On a phone: AR no. and amount on top, buyer and line under them, the download on
                  // the right. Wider: one cell per column (each placement reset with sm:*-auto).
                  className={`${columns} relative grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 px-4 py-3 hover:bg-muted/30`}
                >
                  <Link
                    href={`/paperwork/receipts/${row.id}?from=payment${doc === "loi" ? "&doc=loi" : ""}`}
                    aria-label={`Open the ${name} of ${receiptNumber(row.number)} for ${row.buyerName}`}
                    className="absolute inset-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  />
                  <span className="col-start-1 row-start-1 font-mono text-[13px] text-muted-foreground sm:col-auto sm:row-auto sm:text-foreground">
                    {receiptNumber(row.number)}
                  </span>
                  <span className="col-start-1 row-start-2 min-w-0 sm:col-auto sm:row-auto">
                    <span className="block truncate text-[14px] font-semibold">
                      {row.buyerName}
                    </span>
                    <span className="block text-[12.5px] text-muted-foreground">
                      {calendarDate(row.paidOn)}
                    </span>
                  </span>
                  {/* What the payment was for: the line, then its type. */}
                  <span className="col-start-1 row-start-3 min-w-0 sm:col-auto sm:row-auto">
                    <span className="block truncate text-[13px] sm:text-[14px]">
                      {row.line || <span className="text-muted-foreground">Whole bill</span>}
                    </span>
                    <span className="block text-[12.5px] text-muted-foreground">{type}</span>
                  </span>
                  <span className="col-start-2 row-start-1 text-right font-mono text-[13px] font-semibold tabular-nums sm:col-auto sm:row-auto">
                    {peso(row.amount).replace("₱", "")}
                  </span>
                  <a
                    href={`/api/payments/${row.id}/${doc}`}
                    download
                    aria-label={`Download the ${name} of ${receiptNumber(row.number)}`}
                    title={`Download ${name}`}
                    className={buttonVariants({
                      variant: "secondary",
                      size: "sm",
                      className:
                        "relative z-10 col-start-2 row-start-2 row-span-2 size-9 self-center justify-self-end p-0 sm:col-auto sm:row-auto sm:row-span-1",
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
          {search
            ? `No ${name}s match.`
            : doc === "loi"
              ? "No reservations yet. Each reservation payment has its LOI."
              : "No payments yet. Each payment recorded in Billing has its AR."}
        </p>
      )}
    </section>
  );
}
