import { previewCommissionRecalculation } from "@/features/reports/queries/commission-recalculation.queries";
import { parseReportFilters } from "@/features/reports/schemas/report-filter.schema";
import { csvDate, csvMoney } from "@/lib/http/csv";
import { xlsxResponse } from "@/lib/http/xlsx";
import { getAuthorizationContext } from "@/lib/permissions/authorization";
import { hasPermission } from "@/lib/permissions/policy";

type Share = { name: string; roleName: string; rate: number; amount: number };
const shares = (list: readonly Share[]) =>
  list.map((s) => `${s.name} (${s.roleName} ${s.rate}%): ${s.amount.toFixed(2)}`).join("; ");

/** The Recalculate preview as CSV: each sale's commission now and after, under the page's search. */
export async function GET(request: Request) {
  const context = await getAuthorizationContext();
  if (!context) return new Response("Authentication is required", { status: 401 });
  if (!hasPermission(context, "settings.commissions"))
    return new Response("Forbidden", { status: 403 });

  const filters = parseReportFilters(Object.fromEntries(new URL(request.url).searchParams));
  const preview = await previewCommissionRecalculation(filters);
  return xlsxResponse(
    [
      [
        "Opportunity",
        "Title",
        "Won",
        "Would change",
        "Released",
        "Now",
        "New",
        "Change",
        "Now (who gets what)",
        "New (who gets what)",
      ],
      ...preview.sales.map((sale) => [
        sale.dealCode,
        sale.title,
        csvDate(sale.wonOn),
        sale.changed ? "Yes" : "No",
        csvMoney(sale.released),
        csvMoney(sale.nowTotal),
        csvMoney(sale.nextTotal),
        csvMoney(sale.nextTotal - sale.nowTotal),
        shares(sale.now),
        shares(sale.next),
      ]),
      ...(preview.more
        ? [[], ["Only the first sales are listed. Narrow the dates for the rest."]]
        : []),
    ],
    `vra-commission-recalculation-${filters.from}-to-${filters.to}.xlsx`,
  );
}
