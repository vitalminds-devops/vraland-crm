import { Panel } from "@/components/ui/panel";
import type { BillFigures, DealBill } from "../lib/bill-figures";
import { peso } from "../lib/format";
import { PaymentRow } from "./payment-row";

/** The bill's payments, newest first. */
export function BillPaymentsPanel({
  bill,
  sections,
}: {
  bill: DealBill;
  sections: BillFigures["sections"];
}) {
  // Payments come oldest first.
  const newest = [...bill.payments].reverse();
  return (
    <Panel
      title="Payments"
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
    </Panel>
  );
}
