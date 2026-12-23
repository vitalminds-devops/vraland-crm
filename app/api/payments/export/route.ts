import { listPayments } from "@/features/billing/queries/billing.queries";
import {
  paymentClassificationLabels,
  paymentMethodLabels,
} from "@/features/billing/schemas/billing.schema";
import { formatContactName } from "@/features/contacts/lib/helpers";
import { csvDate, csvMoney, limitNote } from "@/lib/http/csv";
import { xlsxResponse } from "@/lib/http/xlsx";
import { getAuthorizationContext } from "@/lib/permissions/authorization";
import { canViewBilling } from "@/lib/permissions/policy";
import { manilaDate } from "@/lib/utils/manila-time";

// shortcut: one page of 10,000 payments; the file ends with a note when cut off.
const EXPORT_LIMIT = 10_000;

/** Every recorded payment matching the page's search, type and paid-on range, newest first. */
export async function GET(request: Request) {
  const context = await getAuthorizationContext();
  if (!context) return new Response("Authentication is required", { status: 401 });
  if (!canViewBilling(context)) return new Response("Forbidden", { status: 403 });

  const params = new URL(request.url).searchParams;
  // The page's search and paid-on range; listPayments ignores a range that isn't a date.
  const data = await listPayments({
    page: 1,
    pageSize: EXPORT_LIMIT,
    search: params.get("search") || undefined,
    paidFrom: params.get("from") || undefined,
    paidTo: params.get("to") || undefined,
    type: params.get("type") || undefined,
  });

  // Newest payment first, as the payments page lists them.
  return xlsxResponse(
    [
      [
        "Contact",
        "Opportunity",
        "Unit or parking",
        "Type",
        "Method",
        "Assigned to",
        "Date paid",
        "Invoice no.",
        "Amount",
      ],
      ...data.rows.map((row) => [
        row.firstName
          ? formatContactName({ firstName: row.firstName, lastName: row.lastName ?? "" })
          : null,
        row.dealCode,
        row.unitLabel,
        paymentClassificationLabels[
          row.classification as keyof typeof paymentClassificationLabels
        ] ?? row.classification,
        paymentMethodLabels[row.method as keyof typeof paymentMethodLabels] ?? row.method,
        [row.brokerFirstName, row.brokerLastName].filter(Boolean).join(" "),
        csvDate(row.paidOn),
        row.referenceNo,
        csvMoney(row.amount),
      ]),
      ...limitNote(data.rows.length, EXPORT_LIMIT),
    ],
    `vra-payments-${manilaDate()}.xlsx`,
  );
}
