import { Download } from "lucide-react";
import { notFound } from "next/navigation";
import { BackButton } from "@/components/common/back-button";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { buttonVariants } from "@/components/ui/button";
import { UrlParamDate } from "@/components/common/url-param-date";
import { UrlParamSelect } from "@/components/common/url-param-select";
import { CtsPreview, PrintCtsButton } from "@/features/deals/components/cts-preview";
import { getDealCtsHeader } from "@/features/deals/queries/deal-cts.queries";
import { documentDate } from "@/lib/http/file-route";
import { requirePagePermission } from "@/lib/permissions/authorization";
import { manilaToday } from "@/lib/utils/manila-time";

export default async function DealCtsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ line?: string | string[]; date?: string }>;
}) {
  await requirePagePermission("deals.view");
  // The contract prints the bill and the buyer's TIN.
  await requirePagePermission("billing.view");
  const [{ id }, { line, date: picked }] = await Promise.all([params, searchParams]);
  const deal = await getDealCtsHeader(id);
  if (!deal?.lines.length) notFound();
  // One contract per unit or parking slot on the bill; the first unless one is picked.
  const chosen = deal.lines.find((option) => option.id === line) ?? deal.lines[0];
  // Signed today unless another date is picked.
  const date = documentDate(picked);
  const file = `/api/deals/${id}/cts?${new URLSearchParams({ line: chosen.id, ...(date && { date }) })}`;
  // The picker is named by what its lines sell.
  const parkingLines = deal.lines.filter((option) => option.parking).length;
  const pick =
    parkingLines === 0
      ? "Unit"
      : parkingLines === deal.lines.length
        ? "Parking"
        : "Unit or parking";

  return (
    <PageContainer>
      <PageHeader
        title="Contract to Sell"
        description={`${deal.code} · ${deal.title}`}
        actions={
          <>
            {deal.lines.length > 1 && (
              <UrlParamSelect name="line" label={pick} options={deal.lines} value={chosen.id} />
            )}
            <UrlParamDate name="date" label="Date" value={date ?? manilaToday()} />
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
        <CtsPreview key={file} src={file} />
      </div>
    </PageContainer>
  );
}
