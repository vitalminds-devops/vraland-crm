import { Download } from "lucide-react";
import { notFound } from "next/navigation";
import { BackButton } from "@/components/common/back-button";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { UrlParamDate } from "@/components/common/url-param-date";
import { buttonVariants } from "@/components/ui/button";
import { CtsPreview, PrintCtsButton } from "@/features/deals/components/cts-preview";
import { getLoiFile, getReceiptFile } from "@/features/receipts/queries/receipt.queries";
import {
  getPaymentLoiFile,
  getPaymentReceiptFile,
  getReceiptLines,
} from "@/features/receipts/queries/payment-receipt.queries";
import { receiptLineIds, redated, withMonth } from "@/features/receipts/lib/receipt";
import { ReceiptMonthPicker } from "@/features/receipts/components/receipt-month-picker";
import { SheetLinesPicker } from "@/features/billing/components/sheet-lines-picker";
import { VoidReceiptButton } from "@/features/receipts/components/void-receipt-button";
import { documentDate } from "@/lib/http/file-route";
import { requirePagePermission } from "@/lib/permissions/authorization";
import { canManageBilling } from "@/lib/permissions/policy";

/**
 * One AR, or with `?doc=loi` the buyer's letter of intent, as Word lays it out. With
 * `?from=payment` the id is a payment's, whose AR is filled from its records; otherwise it is an
 * AR made before ARs came from payments. `?date=` dates the document instead, and on a payment's
 * AR `?line=` merges the payments of its kind made that day on those bill lines.
 */
export default async function ReceiptPreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    doc?: string;
    from?: string;
    date?: string;
    line?: string | string[];
    month?: string;
  }>;
}) {
  const context = await requirePagePermission("billing.view");
  const [{ id }, { doc, from, date: picked, line, month: pickedMonth }] = await Promise.all([
    params,
    searchParams,
  ]);
  // Which month the AR names: the month paid (default) or the month the payment is for.
  const month = pickedMonth === "due" ? "due" : "paid";
  const loi = doc === "loi";
  const payment = from === "payment";
  // The payment's own line always, plus the asked lines that have a payment to merge.
  const merge = payment ? await getReceiptLines(id).catch(() => null) : null;
  const lineIds = merge
    ? [
        merge.anchorLineId,
        ...receiptLineIds(line).filter(
          (lineId) =>
            lineId !== merge.anchorLineId && merge.lines.some((option) => option.id === lineId),
        ),
      ]
    : [];
  const load = payment
    ? (paymentId: string) =>
        (loi ? getPaymentLoiFile : getPaymentReceiptFile)(paymentId, lineIds.slice(1))
    : loi
      ? getLoiFile
      : getReceiptFile;
  const record = await load(id).catch(() => null);
  if (!record) notFound();
  const base = payment ? `/api/payments/${id}` : `/api/receipts/${id}`;
  const date = documentDate(picked);
  const path = loi ? `${base}/loi` : payment ? `${base}/ar` : base;
  // One address for the preview and the download, so both show the same document.
  const query = new URLSearchParams([
    ...lineIds.slice(1).map((lineId) => ["line", lineId]),
    ...(date ? [["date", date]] : []),
    ...(!loi && month === "due" ? [["month", month]] : []),
  ]);
  const file = query.size ? `${path}?${query}` : path;
  const fields = withMonth(redated(record.fields, date), month);

  return (
    <PageContainer>
      <PageHeader
        title={loi ? "Letter of intent" : "Acknowledgement receipt"}
        description={[fields.buyer_name, loi ? fields.date : fields.payment_date]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <>
            {/* A waiting AR on a lead has no bill to void it from. */}
            {!loi && "waiting" in record && record.waiting && canManageBilling(context) && (
              <VoidReceiptButton receiptId={id} />
            )}
            {merge && merge.lines.length > 1 && (
              <SheetLinesPicker options={merge.lines} value={lineIds} locked={merge.anchorLineId} />
            )}
            {!loi && <ReceiptMonthPicker value={month} />}
            <UrlParamDate
              name="date"
              label="Date"
              value={date ?? ""}
              placeholder={record.fields.date}
            />
            <PrintCtsButton />
            <a
              href={file}
              download
              className={buttonVariants({ variant: "secondary", className: "gap-2" })}
            >
              <Download aria-hidden="true" className="size-4" />
              Download Word
            </a>
            {/* Opened from a bill, Paperwork or a contact: Back returns there. */}
            <BackButton
              fallbackHref={loi ? "/paperwork?tab=loi" : "/paperwork?tab=ar"}
              label="Back"
            />
          </>
        }
      />
      <div className="mt-6">
        <CtsPreview key={file} src={file} kind={loi ? "loi" : "ar"} />
      </div>
    </PageContainer>
  );
}
