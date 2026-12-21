import type { ReactNode } from "react";
import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import type { BillFigures, DealBill } from "../lib/bill-figures";
import { peso } from "../lib/format";
import { paymentGrid, PaymentRow } from "./payment-row";

/** The bill's payments, newest first, as columns on wider screens with the total underneath. */
export function BillPaymentsPanel({
  bill,
  sections,
  record,
}: {
  bill: DealBill;
  sections: BillFigures["sections"];
  /** Record payment, when the viewer may. */
  record?: ReactNode;
}) {
  // Payments come oldest first.
  const newest = [...bill.payments].reverse();
  const count = bill.payments.length;
  return (
    <Panel title={`${count} payment${count === 1 ? "" : "s"}`} actions={record} flush>
      {newest.length ? (
        <>
          <div
            aria-hidden="true"
            className={cn(
              "hidden border-b border-border/40 px-4 py-2 text-[12px] text-muted-foreground",
              paymentGrid,
            )}
          >
            <span>Paid</span>
            <span>Paid for</span>
            <span>Method</span>
            <span>Documents</span>
            <span className="text-right">Amount</span>
            <span />
          </div>
          <ul className="divide-y divide-border/40">
            {newest.map((payment) => (
              <PaymentRow
                key={payment.id}
                payment={payment}
                sections={sections}
                canManage={bill.canManage}
              />
            ))}
          </ul>
          <div className="flex justify-between border-t border-border/60 px-4 py-2.5 text-[13px]">
            <span className="text-muted-foreground">Total paid</span>
            <span className="font-semibold tabular-nums">{peso(bill.paid ?? 0)}</span>
          </div>
        </>
      ) : (
        <p className="px-4 py-6 text-center text-[13px] text-muted-foreground">
          {bill.billId ? "No payments yet." : "Save the bill first."}
        </p>
      )}
    </Panel>
  );
}
