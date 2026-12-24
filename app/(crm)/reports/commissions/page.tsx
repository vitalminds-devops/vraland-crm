import { CommissionReportTable } from "@/features/reports/components/commission-report-table";
import { ReportShell } from "@/features/reports/components/report-shell";
import { SegmentedLinks } from "@/components/common/segmented-links";
import { soldCounts } from "@/features/dashboard/lib/sold-count";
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
      description={
        filters.sold
          ? "Each person's commission on sales won in the period."
          : "Commission on sales won, and expected on sales reserved, in the period."
      }
      active="/reports/commissions"
      filters={filters}
      options={options}
      toolbar={
        <SegmentedLinks
          label="Count as sold"
          options={soldCounts.map((option) => {
            const query = new URLSearchParams(
              Object.entries(filters).filter((entry): entry is [string, string] =>
                Boolean(entry[1]),
              ),
            );
            if (option.id === "won") query.set("sold", "won");
            else query.delete("sold");
            return {
              href: `/reports/commissions?${query}`,
              label: option.label,
              active: option.id === (filters.sold ?? "all"),
            };
          })}
        />
      }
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
