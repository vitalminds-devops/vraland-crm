import type { ReactNode } from "react";
import { Panel } from "@/components/ui/panel";
import type { BillFigures, DealBill } from "../lib/bill-figures";
import { peso } from "../lib/format";
import { PaymentRow } from "./payment-row";

/** The bill's payments, newest first; `limit` shows only the latest, with `more` under them. */
export function BillPaymentsPanel({
  bill,
  sections,
  title = "Payments",
  limit,
  more,
}: {
  bill: DealBill;
  sections: BillFigures["sections"];
  title?: string;
  limit?: number;
  more?: ReactNode;
}) {
  // Payments come oldest first.
  const newest = [...bill.payments].reverse().slice(0, limit);
  return (
    <Panel
      title={title}
      meta={
        bill.payments.length ? (
          <span className="tabular-nums">{peso(bill.paid ?? 0)}</span>
        ) : undefined
      }
      flush
    >
      {newest.length ? (
        <ul className="divide-y divide-border/40">
          {newest.map((payment) => (
            <PaymentRow
              key={payment.id}
              payment={payment}
              payments={bill.payments}
              sections={sections}
              canManage={bill.canManage}
            />
          ))}
        </ul>
      ) : (
        <p className="px-4 py-6 text-center text-[13px] text-muted-foreground">
          {bill.billId ? "No payments yet." : "Save the bill first."}
        </p>
      )}
      {newest.length > 0 && more}
    </Panel>
  );
}
