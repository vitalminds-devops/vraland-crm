import { listEarnedCommissions } from "@/features/settings/queries/commission-export.queries";
import { csvResponse, limitNote } from "@/lib/http/csv";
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
  return csvResponse(
    [
      [
        "Won on",
        "Opportunity",
        "Title",
        "Name",
        "Role",
        "Rate (%)",
        "Base (PHP)",
        "Commission (PHP)",
      ],
      ...rows.map((row) => [
        row.wonOn,
        row.dealCode,
        row.dealTitle,
        `${row.firstName} ${row.lastName}`,
        row.roleName,
        row.rate,
        row.baseAmount,
        row.amount,
      ]),
      ...limitNote(rows.length, EXPORT_LIMIT),
    ],
    `vra-commissions-${manilaDate()}.csv`,
  );
}
