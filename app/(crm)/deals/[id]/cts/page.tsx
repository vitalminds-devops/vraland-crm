import { Download } from "lucide-react";
import { notFound } from "next/navigation";
import { BackButton } from "@/components/common/back-button";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { buttonVariants } from "@/components/ui/button";
import { CtsPreview, PrintCtsButton } from "@/features/deals/components/cts-preview";
import { getDealCtsHeader } from "@/features/deals/queries/deal-cts.queries";
import { requirePagePermission } from "@/lib/permissions/authorization";

export default async function DealCtsPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePagePermission("deals.view");
  const { id } = await params;
  const deal = await getDealCtsHeader(id);
  if (!deal?.hasBill) notFound();
  const file = `/api/deals/${id}/cts`;

  return (
    <PageContainer>
      <PageHeader
        title="Contract to Sell"
        description={`${deal.code} · ${deal.title}`}
        actions={
          <>
            <PrintCtsButton />
            <a
              href={file}
              download
              className={buttonVariants({ variant: "secondary", className: "gap-2" })}
            >
              <Download aria-hidden="true" className="size-4" />
              Download Word
            </a>
            <BackButton fallbackHref={`/deals/${id}`} label="Back to opportunity" />
          </>
        }
      />
      <div className="mt-6">
        <CtsPreview src={file} />
      </div>
    </PageContainer>
  );
}
