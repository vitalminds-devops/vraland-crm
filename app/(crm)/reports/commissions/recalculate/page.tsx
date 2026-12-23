import { BackButton } from "@/components/common/back-button";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { Download } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { RecalculationPicker } from "@/features/deals/components/recalculation-picker";
import {
  previewCommissionRecalculation,
  RECALCULATION_PREVIEW_LIMIT,
} from "@/features/reports/queries/commission-recalculation.queries";
import { getReportOptions } from "@/features/reports/queries/report.queries";
import { parseReportFilters } from "@/features/reports/schemas/report-filter.schema";
import { requirePagePermission } from "@/lib/permissions/authorization";
import { hasPermission } from "@/lib/permissions/policy";

export default async function RecalculateCommissionsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const context = await requirePagePermission("settings.commissions");
  // The person and development lists come with report access; without it the filters are dates only.
  const canReport = hasPermission(context, "reports.view");
  const params = await searchParams;
  const filters = parseReportFilters(params);
  // Sales are looked up only once Find sales is pressed, so opening the page reads nothing.
  const find = params.find === "1";
  const [options, preview] = await Promise.all([
    canReport ? getReportOptions() : { agents: [], developments: [] },
    find ? previewCommissionRecalculation(filters) : null,
  ]);
  const label = "text-[12.5px] font-medium";

  return (
    <PageContainer>
      <PageHeader
        title="Recalculate commissions"
        description="Redo picked sales with today's commission rules."
        actions={
          <>
            {preview && (
              <a
                href={`/api/reports/recalculation/export?${new URLSearchParams(
                  Object.entries(params).flatMap(([key, value]) =>
                    typeof value === "string" ? [[key, value]] : [],
                  ),
                )}`}
                className={buttonVariants({ variant: "secondary" })}
              >
                <Download aria-hidden="true" className="mr-2 h-4 w-4" />
                Export
              </a>
            )}
            <BackButton
              fallbackHref={`/reports/commissions?from=${filters.from}&to=${filters.to}`}
              label="Back to commissions"
            />
          </>
        }
      />
      <form
        method="get"
        className="mb-4 grid gap-3 rounded-xl border border-border/60 bg-card p-4 sm:grid-cols-2 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto] lg:items-end"
      >
        <input type="hidden" name="find" value="1" />
        <label className={`grid gap-1.5 ${label}`}>
          Won from
          <DatePicker name="from" required defaultValue={filters.from} />
        </label>
        <label className={`grid gap-1.5 ${label}`}>
          Won to
          <DatePicker name="to" required defaultValue={filters.to} />
        </label>
        <label className={`grid gap-1.5 ${label}`}>
          Person
          <NativeSelect name="agent" defaultValue={filters.agent ?? ""}>
            <NativeSelectOption value="">Everyone</NativeSelectOption>
            {options.agents.map((agent) => (
              <NativeSelectOption key={agent.id} value={agent.id}>
                {agent.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
        <label className={`grid gap-1.5 ${label}`}>
          Development
          <NativeSelect name="development" defaultValue={filters.development ?? ""}>
            <NativeSelectOption value="">All</NativeSelectOption>
            {options.developments.map((development) => (
              <NativeSelectOption key={development.id} value={development.id}>
                {development.name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </label>
        <Button type="submit">Find sales</Button>
      </form>
      {preview && (
        <>
          {preview.more && (
            <p className="mb-3 text-[12.5px] text-amber-700 dark:text-amber-400">
              Showing the first {RECALCULATION_PREVIEW_LIMIT} sales. Narrow the dates for the rest.
            </p>
          )}
          <RecalculationPicker
            // A new search starts a fresh selection.
            key={JSON.stringify(params)}
            sales={preview.sales}
            from={filters.from}
            to={filters.to}
          />
        </>
      )}
    </PageContainer>
  );
}
