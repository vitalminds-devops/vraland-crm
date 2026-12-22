import {
  billLineKind,
  billLineKindLabels,
  parseBillLineKind,
} from "@/features/billing/lib/bill-line-kinds";
import { billStatusBadge } from "@/features/billing/lib/format";
import {
  billStatuses,
  listBilling,
  listBillLinesForExport,
  type BillStatus,
} from "@/features/billing/queries/billing.queries";
import { formatContactName } from "@/features/contacts/lib/helpers";
import { csvResponse, limitNote } from "@/lib/http/csv";
import { getAuthorizationContext } from "@/lib/permissions/authorization";
import { canViewBilling } from "@/lib/permissions/policy";
import { manilaDate } from "@/lib/utils/manila-time";

// shortcut: one page of 10,000 opportunities; the file ends with a note when cut off.
const EXPORT_LIMIT = 10_000;

/** The billing list under the page's search and status filter; `?kind=` lists one kind of line. */
export async function GET(request: Request) {
  const context = await getAuthorizationContext();
  if (!context) return new Response("Authentication is required", { status: 401 });
  if (!canViewBilling(context)) return new Response("Forbidden", { status: 403 });

  const params = new URL(request.url).searchParams;
  const status = params.get("status");
  const data = await listBilling({
    page: 1,
    pageSize: EXPORT_LIMIT,
    search: params.get("search") || undefined,
    status: (billStatuses as readonly string[]).includes(status ?? "")
      ? (status as BillStatus)
      : undefined,
  });

  // Narrowed to one kind of line (units, House improvement or parking): one row per line.
  const kind = parseBillLineKind(params.get("kind"));
  if (kind) {
    const bills = new Map(data.rows.flatMap((row) => (row.billId ? [[row.billId, row]] : [])));
    const lines = (await listBillLinesForExport([...bills.keys()])).filter(
      (line) => billLineKind(line) === kind,
    );
    return csvResponse(
      [
        [
          "Opportunity",
          "Contact",
          "Stage",
          "Team lead",
          billLineKindLabels[kind],
          "Total (PHP)",
          "Paid (PHP)",
          "Balance (PHP)",
        ],
        ...lines.map((line) => {
          const row = bills.get(line.billId)!;
          return [
            row.dealCode,
            row.contactId
              ? formatContactName({ firstName: row.firstName ?? "", lastName: row.lastName ?? "" })
              : row.title,
            row.stageName,
            [row.brokerFirstName, row.brokerLastName].filter(Boolean).join(" "),
            line.unitLabel,
            line.total.toFixed(2),
            line.paid,
            Math.max(0, line.total - Number(line.paid)).toFixed(2),
          ];
        }),
        ...limitNote(data.rows.length, EXPORT_LIMIT),
      ],
      `vra-billing-${kind.replace("_", "-")}-${manilaDate()}.csv`,
    );
  }

  return csvResponse(
    [
      [
        "Opportunity",
        "Contact",
        "Stage",
        "Team lead",
        "Property / unit or parking",
        "Bill total (PHP)",
        "Paid (PHP)",
        "Balance (PHP)",
        "Status",
      ],
      ...data.rows.map((row) => [
        row.dealCode,
        row.contactId
          ? formatContactName({ firstName: row.firstName ?? "", lastName: row.lastName ?? "" })
          : row.title,
        row.stageName,
        [row.brokerFirstName, row.brokerLastName].filter(Boolean).join(" "),
        row.unitLabel ?? [row.unitCode, row.developmentName].filter(Boolean).join(" · "),
        row.total,
        row.total === null ? null : row.paid,
        row.total === null ? null : Math.max(0, Number(row.total) - Number(row.paid)),
        billStatusBadge[row.status as BillStatus]?.label ?? row.status,
      ]),
      ...limitNote(data.rows.length, EXPORT_LIMIT),
    ],
    `vra-billing-${manilaDate()}.csv`,
  );
}
