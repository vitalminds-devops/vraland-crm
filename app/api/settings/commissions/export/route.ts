import { listEarnedCommissions } from "@/features/settings/queries/commission-export.queries";
import { csvDate, csvMoney, csvPercent, limitNote } from "@/lib/http/csv";
import { xlsxResponse } from "@/lib/http/xlsx";
import { getAuthorizationContext } from "@/lib/permissions/authorization";
import { hasPermission } from "@/lib/permissions/policy";
import { manilaDate } from "@/lib/utils/manila-time";

// shortcut: one page of 10,000 commissions; the file ends with a note when cut off.
const EXPORT_LIMIT = 10_000;

/** Who earned what on each won opportunity. */
export async function GET() {
  const context = await getAuthorizationContext();
  if (!context) return new Response("Authentication is required", { status: 401 });
  if (!hasPermission(context, "settings.commissions")) {
    return new Response("Forbidden", { status: 403 });
  }

  const rows = await listEarnedCommissions(EXPORT_LIMIT);
  // Newest win first, then by opportunity, so one sale's commissions sit together.
  const sorted = [...rows].sort(
    (a, b) =>
      String(b.wonOn ?? "").localeCompare(String(a.wonOn ?? "")) ||
      a.dealCode.localeCompare(b.dealCode),
  );
  return xlsxResponse(
    [
      ["Opportunity", "Title", "Assigned to", "Role", "Won", "Rate (%)", "Base", "Commission"],
      ...sorted.map((row) => [
        row.dealCode,
        row.dealTitle,
        [row.firstName, row.lastName].filter(Boolean).join(" "),
        row.roleName,
        csvDate(row.wonOn),
        csvPercent(row.rate),
        csvMoney(row.baseAmount),
        csvMoney(row.amount),
      ]),
      ...limitNote(rows.length, EXPORT_LIMIT),
    ],
    `vra-commissions-${manilaDate()}.xlsx`,
  );
}
