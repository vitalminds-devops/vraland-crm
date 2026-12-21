import Link from "next/link";
import { FileCheck2, Paperclip } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { DotBadge } from "@/components/ui/dot-badge";
import { mergedReceiptHref } from "@/features/receipts/lib/receipt";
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
  className: "h-8 gap-1.5 px-2.5 text-[12.5px]",
});

/** One payment: amount and date, its type and line, method and invoice no., then its documents. */
export function PaymentRow({
  payment,
  payments,
  sections,
  canManage,
}: {
  payment: DealBill["payments"][number];
  /** Every payment on the bill, to merge an AR with the lines paid with it that day. */
  payments: DealBill["payments"];
  sections: BillFigures["sections"];
  canManage: boolean;
}) {
  const label =
    payment.billItemId && sections.find((section) => section.id === payment.billItemId)?.label;
  return (
    <li className="space-y-1 px-4 py-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[15px] font-semibold tabular-nums">{peso(payment.amount)}</p>
        <span className="shrink-0 text-[12px] text-muted-foreground tabular-nums">
          {calendarDate(payment.paidOn)}
        </span>
      </div>
      <div className="flex min-w-0 items-center gap-2">
        <DotBadge
          tone={paymentTypeTone[payment.classification] ?? "gray"}
          className="shrink-0 px-2 py-0.5 text-[11.5px]"
        >
          {paymentClassificationLabels[
            payment.classification as keyof typeof paymentClassificationLabels
          ] ?? payment.classification}
        </DotBadge>
        {label && <p className="truncate text-[13px] font-medium">{label}</p>}
      </div>
      {label
        ? null
        : sections.length > 0 && (
            <>
              <p className="text-[13px] font-medium text-amber-700 dark:text-amber-400">
                Not assigned
              </p>
              {canManage && <AssignPaymentSelect paymentId={payment.id} lines={sections} />}
            </>
          )}
      <p className="text-[12px] break-words text-muted-foreground">
        {[
          paymentMethodLabels[payment.method as keyof typeof paymentMethodLabels] ?? payment.method,
          payment.referenceNo && `Invoice no. ${payment.referenceNo}`,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {payment.notes && <p className="text-[12px] text-muted-foreground">{payment.notes}</p>}
      {/* Every payment has its AR, filled from it; a reservation also its LOI. */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        <Link href={mergedReceiptHref(payment, payments)} className={docLink}>
          <FileCheck2 aria-hidden="true" className="size-3.5" />
          AR
        </Link>
        {payment.classification === "reservation" && (
          <Link href={mergedReceiptHref(payment, payments, "loi")} className={docLink}>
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
        {canManage && (
          <span className="ml-auto">
            <RemovePaymentButton paymentId={payment.id} amount={payment.amount} />
          </span>
        )}
      </div>
    </li>
  );
}
