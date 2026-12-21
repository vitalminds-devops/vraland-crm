import Link from "next/link";
import { FileCheck2, Paperclip } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { DotBadge } from "@/components/ui/dot-badge";
import { paymentReceiptHref } from "@/features/receipts/lib/receipt";
import { cn } from "@/lib/utils/cn";
import type { BillFigures, DealBill } from "../lib/bill-figures";
import { calendarDate, peso } from "../lib/format";
import { paymentTypeTone } from "../lib/payment-tone";
import { paymentClassificationLabels, paymentMethodLabels } from "../schemas/billing.schema";
import { AssignPaymentSelect } from "./assign-payment-select";
import { RemovePaymentButton } from "./payment-dialogs";

/** A payment's documents (AR, LOI, slip) as small buttons, easy to see and tap. */
const docLink = buttonVariants({
  variant: "secondary",
  size: "sm",
  className: "h-7 gap-1 px-2 text-[12px]",
});

/** The columns the Payments header and every row share on wider screens. */
export const paymentGrid =
  "sm:grid sm:grid-cols-[5.5rem_minmax(0,1fr)_minmax(0,9rem)_7.5rem_7.5rem_2rem] sm:items-center sm:gap-3";

/** One payment: date, what it paid for and its type, method and invoice no., documents, amount. */
export function PaymentRow({
  payment,
  sections,
  canManage,
}: {
  payment: DealBill["payments"][number];
  sections: BillFigures["sections"];
  canManage: boolean;
}) {
  const label =
    payment.billItemId && sections.find((section) => section.id === payment.billItemId)?.label;
  const type =
    paymentClassificationLabels[
      payment.classification as keyof typeof paymentClassificationLabels
    ] ?? payment.classification;
  return (
    <li
      className={cn("grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 px-4 py-2.5", paymentGrid)}
    >
      {/* Phones stack it: amount and date, then what it paid for, method, documents. */}
      <span className="order-2 text-right text-[12px] text-muted-foreground tabular-nums sm:order-none sm:text-left">
        {calendarDate(payment.paidOn)}
      </span>
      <div className="order-3 col-span-2 min-w-0 sm:order-none sm:col-span-1">
        {label ? (
          <p className="truncate text-[13px] font-medium" title={label}>
            {label}
          </p>
        ) : (
          sections.length > 0 && (
            <>
              <p className="text-[13px] font-medium text-amber-700 dark:text-amber-400">
                Not assigned
              </p>
              {canManage && <AssignPaymentSelect paymentId={payment.id} lines={sections} />}
            </>
          )
        )}
        <div className="mt-1 flex min-w-0 items-center gap-1.5">
          <DotBadge
            tone={paymentTypeTone[payment.classification] ?? "gray"}
            className="shrink-0 px-1.5 py-0 text-[11px] leading-5"
          >
            {type}
          </DotBadge>
          {payment.notes && (
            <span className="truncate text-[11.5px] text-muted-foreground" title={payment.notes}>
              {payment.notes}
            </span>
          )}
        </div>
      </div>
      <div className="order-4 col-span-2 min-w-0 text-[12.5px] sm:order-none sm:col-span-1">
        <p>
          {paymentMethodLabels[payment.method as keyof typeof paymentMethodLabels] ??
            payment.method}
        </p>
        {payment.referenceNo && (
          <p className="truncate text-muted-foreground" title={payment.referenceNo}>
            Invoice no. {payment.referenceNo}
          </p>
        )}
      </div>
      {/* Every payment has its AR, filled from it; a reservation also its LOI. */}
      <div className="order-5 flex flex-wrap items-center gap-1 sm:order-none">
        <Link href={paymentReceiptHref(payment.id)} className={docLink}>
          <FileCheck2 aria-hidden="true" className="size-3.5" />
          AR
        </Link>
        {payment.classification === "reservation" && (
          <Link href={paymentReceiptHref(payment.id, "loi")} className={docLink}>
            <FileCheck2 aria-hidden="true" className="size-3.5" />
            LOI
          </Link>
        )}
        {payment.transactionSlipDocumentId && (
          <a href={`/api/payments/${payment.id}/slip`} className={docLink}>
            <Paperclip aria-hidden="true" className="size-3.5" />
            Slip
          </a>
        )}
      </div>
      <p className="order-1 text-[14px] font-semibold tabular-nums sm:order-none sm:text-right">
        {peso(payment.amount)}
      </p>
      <span className="order-6 justify-self-end sm:order-none">
        {canManage && <RemovePaymentButton paymentId={payment.id} amount={payment.amount} />}
      </span>
    </li>
  );
}
