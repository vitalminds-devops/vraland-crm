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
} from "@/features/receipts/queries/payment-receipt.queries";
import { redated } from "@/features/receipts/lib/receipt";
import { VoidReceiptButton } from "@/features/receipts/components/void-receipt-button";
import { documentDate } from "@/lib/http/file-route";
import { requirePagePermission } from "@/lib/permissions/authorization";
import { canManageBilling } from "@/lib/permissions/policy";

/**
 * One AR, or with `?doc=loi` the buyer's letter of intent, as Word lays it out. With
 * `?from=payment` the id is a payment's, whose AR is filled from its records; otherwise it is an
 * AR made before ARs came from payments. `?date=` dates the document instead.
 */
export default async function ReceiptPreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ doc?: string; from?: string; date?: string }>;
}) {
  const context = await requirePagePermission("billing.view");
  const [{ id }, { doc, from, date: picked }] = await Promise.all([params, searchParams]);
  const loi = doc === "loi";
  const payment = from === "payment";
  const load = payment
    ? loi
      ? getPaymentLoiFile
      : getPaymentReceiptFile
    : loi
      ? getLoiFile
      : getReceiptFile;
  const record = await load(id).catch(() => null);
  if (!record) notFound();
  const base = payment ? `/api/payments/${id}` : `/api/receipts/${id}`;
  const date = documentDate(picked);
  const path = loi ? `${base}/loi` : payment ? `${base}/ar` : base;
  const file = date ? `${path}?date=${date}` : path;
  const fields = redated(record.fields, date);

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
            <BackButton
              fallbackHref={loi ? "/paperwork?tab=loi" : "/paperwork?tab=ar"}
              label="Back to Paperwork"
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
