import { CommissionReportTable } from "@/features/reports/components/commission-report-table";
import { ReportShell } from "@/features/reports/components/report-shell";
import { RefreshCw } from "lucide-react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { CommissionRecalculationHistory } from "@/features/reports/components/commission-recalculation-history";
import {
  getCommissionReport,
  listCommissionRecalculations,
} from "@/features/reports/queries/commission-report.queries";
import { getReportOptions } from "@/features/reports/queries/report.queries";
import { parseReportFilters } from "@/features/reports/schemas/report-filter.schema";
import { requirePagePermission } from "@/lib/permissions/authorization";
import { hasPermission } from "@/lib/permissions/policy";

export default async function CommissionReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const context = await requirePagePermission("reports.view");
  const filters = parseReportFilters(await searchParams);
  // Recalculating, and its history, is for those who manage Settings → Commissions.
  const canRecalculate = hasPermission(context, "settings.commissions");
  const [data, options, recalculations] = await Promise.all([
    getCommissionReport(filters),
    getReportOptions(),
    canRecalculate ? listCommissionRecalculations() : [],
  ]);

  return (
    <ReportShell
      title="Commissions"
      description="Each person's commission on sales won in the period, and what is released."
      active="/reports/commissions"
      filters={filters}
      options={options}
    >
      <CommissionReportTable
        people={data.people}
        action={
          canRecalculate && (
            <Link
              href={`/reports/commissions/recalculate?from=${filters.from}&to=${filters.to}`}
              className={buttonVariants({
                variant: "secondary",
                size: "sm",
                className: "gap-1.5 print:hidden",
              })}
            >
              <RefreshCw aria-hidden="true" className="size-3.5" />
              Recalculate…
            </Link>
          )
        }
      />
      {canRecalculate && <CommissionRecalculationHistory entries={recalculations} />}
    </ReportShell>
  );
}
