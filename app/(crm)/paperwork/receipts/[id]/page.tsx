import { Download } from "lucide-react";
import { notFound } from "next/navigation";
import { BackButton } from "@/components/common/back-button";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { buttonVariants } from "@/components/ui/button";
import { CtsPreview, PrintCtsButton } from "@/features/deals/components/cts-preview";
import { getLoiFile, getReceiptFile } from "@/features/receipts/queries/receipt.queries";
import { VoidReceiptButton } from "@/features/receipts/components/void-receipt-button";
import { requirePagePermission } from "@/lib/permissions/authorization";
import { canManageBilling } from "@/lib/permissions/policy";

/** One AR, or with `?doc=loi` the buyer's letter of intent, as Word lays it out. */
export default async function ReceiptPreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ doc?: string }>;
}) {
  const context = await requirePagePermission("billing.view");
  const [{ id }, { doc }] = await Promise.all([params, searchParams]);
  const loi = doc === "loi";
  const record = await (loi ? getLoiFile(id) : getReceiptFile(id)).catch(() => null);
  if (!record) notFound();
  const file = loi ? `/api/receipts/${id}/loi` : `/api/receipts/${id}`;
  const fields: Record<string, string> = record.fields;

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
