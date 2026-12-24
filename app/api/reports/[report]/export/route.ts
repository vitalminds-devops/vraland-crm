import {
  getAgentReport,
  getForecastReport,
  getSalesReport,
} from "@/features/reports/queries/report.queries";
import {
  parseReportFilters,
  type ReportFilters,
} from "@/features/reports/schemas/report-filter.schema";
import {
  COMMISSION_REPORT_LIMIT,
  getCommissionReport,
} from "@/features/reports/queries/commission-report.queries";
import { COMMISSION_INSTALLMENTS } from "@/features/reports/lib/commission-release";
import { getAuthorizationContext } from "@/lib/permissions/authorization";
import { reportMonth } from "@/features/reports/lib/report-metrics";
import { csvDate, csvMoney, csvPercent, limitNote, type CsvCell } from "@/lib/http/csv";
import { xlsxResponse } from "@/lib/http/xlsx";
import { hasPermission } from "@/lib/permissions/policy";

// shortcut: the sales export stops at 10,000 closed deals; page through it if a period ever holds more.
const EXPORT_LIMIT = 10_000;

/** Each report's rows, under the same filters as its page. */
const exporters: Record<string, (filters: ReportFilters) => Promise<CsvCell[][]>> = {
  async sales(filters) {
    const data = await getSalesReport(filters, EXPORT_LIMIT);
    return [
      // Newest win first (the query's order), as on the report.
      ["Opportunity", "Property", "Assigned to", filters.sold ? "Won" : "Sold", "Amount"],
      ...data.closedDeals.map((deal) => [
        deal.title,
        deal.propertyTitle,
        deal.agentName,
        csvDate(deal.actualCloseDate),
        csvMoney(deal.amount),
      ]),
      ...limitNote(data.closedDeals.length, EXPORT_LIMIT),
    ];
  },
  async forecast(filters) {
    const data = await getForecastReport(filters);
    return [
      ["Month", "Opportunities", "Total pipeline value", "Weighted sales forecast"],
      ...data.monthly.map((row) => [
        reportMonth(row.month),
        row.deals,
        csvMoney(row.gross),
        csvMoney(row.weighted),
      ]),
      [],
      ["Stage", "Opportunities", "Total pipeline value", "Weighted sales forecast"],
      ...data.stages.map((row) => [
        row.stage,
        row.deals,
        csvMoney(row.gross),
        csvMoney(row.weighted),
      ]),
    ];
  },
  async agents(filters) {
    const data = await getAgentReport(filters);
    return [
      [
        // Ranked as on the report: by sales, then collected.
        "Assigned to",
        "Active leads",
        "Opportunities created",
        "Won",
        "Units sold",
        "Units sold by type",
        "Sales value",
        "Commission",
        // Billing figures, for those who can see billing.
        ...(data.canSeeBilling ? ["Sales", "Collected"] : []),
        "Won / leads (%)",
        "Activities",
      ],
      ...data.agents.map((agent) => [
        agent.name,
        agent.activeLeads,
        agent.deals,
        agent.closedDeals,
        agent.soldUnits,
        agent.soldUnitsByType.map((item) => `${item.type}: ${item.count}`).join("; "),
        csvMoney(agent.salesValue),
        csvMoney(agent.commission),
        ...(data.canSeeBilling ? [agent.sales ?? 0, csvMoney(agent.collected ?? 0)] : []),
        csvPercent(agent.conversionRate),
        agent.activities,
      ]),
    ];
  },
  async commissions(filters) {
    const data = await getCommissionReport(filters);
    return [
      // One row per person per sale, grouped by person as on the report.
      [
        "Person",
        "Role",
        "Opportunity",
        "Title",
        "Unit",
        "Won",
        "Price",
        "Rate (%)",
        "Commission",
        "Per installment",
        `Installments released (of ${COMMISSION_INSTALLMENTS})`,
        "Turnover",
        "Turnover released",
        "Incentive",
        "Released",
        "Tax 10%",
        "Net released",
        "Pending",
      ],
      ...data.people.flatMap((person) =>
        person.records.map((record) => [
          person.name,
          record.roleName,
          record.dealCode,
          record.title,
          record.units,
          csvDate(record.wonOn),
          csvMoney(record.base),
          record.rate,
          csvMoney(record.commission),
          csvMoney(record.perInstallment),
          record.installmentsReleased,
          csvMoney(record.turnover),
          record.turnoverReleased ? "Yes" : "No",
          csvMoney(record.incentive),
          csvMoney(record.released),
          csvMoney(record.tax),
          csvMoney(record.net),
          csvMoney(record.pending),
        ]),
      ),
      ...limitNote(data.total, COMMISSION_REPORT_LIMIT),
    ];
  },
};

export async function GET(request: Request, { params }: { params: Promise<{ report: string }> }) {
  const context = await getAuthorizationContext();
  if (!context) return new Response("Authentication is required", { status: 401 });
  if (!hasPermission(context, "reports.view")) return new Response("Forbidden", { status: 403 });

  const { report } = await params;
  const exporter = Object.hasOwn(exporters, report) ? exporters[report] : undefined;
  if (!exporter) return new Response("Not found", { status: 404 });

  const search = Object.fromEntries(new URL(request.url).searchParams);
  // Forecast looks ahead by default, like its page.
  const filters = parseReportFilters(search, new Date(), report === "forecast" ? "ahead" : "past");
  return xlsxResponse(
    await exporter(filters),
    `vra-${report}-report-${filters.from}-to-${filters.to}.xlsx`,
  );
}
