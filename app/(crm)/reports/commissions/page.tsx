import { CommissionReportTable } from "@/features/reports/components/commission-report-table";
import { ReportShell } from "@/features/reports/components/report-shell";
import { getCommissionReport } from "@/features/reports/queries/commission-report.queries";
import { getReportOptions } from "@/features/reports/queries/report.queries";
import { parseReportFilters } from "@/features/reports/schemas/report-filter.schema";
import { requirePagePermission } from "@/lib/permissions/authorization";

export default async function CommissionReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePagePermission("reports.view");
  const filters = parseReportFilters(await searchParams);
  const [data, options] = await Promise.all([getCommissionReport(filters), getReportOptions()]);

  return (
    <ReportShell
      title="Commissions"
      description="Each person's commission on sales won in the period, and what is released."
      active="/reports/commissions"
      filters={filters}
      options={options}
    >
      <CommissionReportTable people={data.people} />
    </ReportShell>
  );
}
