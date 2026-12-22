import {
  billLineKind,
  billLineKindLabels,
  parseBillLineKind,
} from "@/features/billing/lib/bill-line-kinds";
import { billStatusBadge } from "@/features/billing/lib/format";
import { scheduleBalances } from "@/features/billing/lib/payment-schedule";
import {
  billStatuses,
  getDealBilling,
  listBilling,
  type BillStatus,
} from "@/features/billing/queries/billing.queries";
import { formatContactName } from "@/features/contacts/lib/helpers";
import { csvResponse, limitNote, type CsvCell } from "@/lib/http/csv";
import { getAuthorizationContext } from "@/lib/permissions/authorization";
import { canViewBilling } from "@/lib/permissions/policy";
import { manilaDate } from "@/lib/utils/manila-time";

// shortcut: one page of 10,000 opportunities; the file ends with a note when cut off.
const EXPORT_LIMIT = 10_000;
// shortcut: each bill's schedule is read with the bill page's own query, a few at a time; a bulk
// query would be faster if exports ever reach thousands of bills.
const AT_ONCE = 8;

type Owed = { reservation: number; downpayment: number; balance: number };
const money = (value: number) => value.toFixed(2);
// Short headings: every amount here is what is still owed, in pesos.
const owedHeadings = ["Reservation", "Downpayment", "Balance due", "Total due"];
const owedCells = (owed: Owed) => [
  money(owed.reservation),
  money(owed.downpayment),
  money(owed.balance),
  money(owed.reservation + owed.downpayment + owed.balance),
];

/**
 * The billing list under the page's search and status filter, its balance split by what it is
 * for: the reservation, the monthly downpayment and the final Balance. `?kind=` lists one kind of
 * line (units, House improvement or parking), one row each.
 */
export async function GET(request: Request) {
  const context = await getAuthorizationContext();
  if (!context) return new Response("Authentication is required", { status: 401 });
  if (!canViewBilling(context)) return new Response("Forbidden", { status: 403 });

  const params = new URL(request.url).searchParams;
  const status = params.get("status");
  const kind = parseBillLineKind(params.get("kind"));
  const data = await listBilling({
    page: 1,
    pageSize: EXPORT_LIMIT,
    search: params.get("search") || undefined,
    status: (billStatuses as readonly string[]).includes(status ?? "")
      ? (status as BillStatus)
      : undefined,
  });

  // Each billed opportunity, read as its bill page reads it: lines, schedules and payments.
  const billed = data.rows.filter((row) => row.billId);
  const bills: NonNullable<Awaited<ReturnType<typeof getDealBilling>>>[] = [];
  for (let at = 0; at < billed.length; at += AT_ONCE) {
    const batch = await Promise.all(
      billed.slice(at, at + AT_ONCE).map((row) => getDealBilling(row.dealId)),
    );
    for (const bill of batch) if (bill) bills.push(bill);
  }
  const linesOf = (bill: (typeof bills)[number]) => {
    const improvement = new Set(
      bill.lines.filter((line) => line.houseImprovement).map((line) => line.id),
    );
    return bill.sections.map((section) => ({
      section,
      kind: billLineKind({
        houseImprovement: improvement.has(section.id),
        parking: section.parking,
      }),
      owed: scheduleBalances(section.schedule, section.paid),
    }));
  };
  const rowOf = new Map(data.rows.map((row) => [row.dealId, row]));
  const who = (row: (typeof data.rows)[number]): CsvCell[] => [
    row.dealCode,
    row.contactId
      ? formatContactName({ firstName: row.firstName ?? "", lastName: row.lastName ?? "" })
      : row.title,
    row.stageName,
    [row.brokerFirstName, row.brokerLastName].filter(Boolean).join(" "),
  ];

  if (kind) {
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
          ...owedHeadings,
        ],
        ...bills.flatMap((bill) =>
          linesOf(bill)
            .filter((line) => line.kind === kind)
            .map((line) => [
              ...who(rowOf.get(bill.dealId)!),
              line.section.label,
              line.section.total,
              line.section.paid,
              ...owedCells(line.owed),
            ]),
        ),
        ...limitNote(data.rows.length, EXPORT_LIMIT),
      ],
      `vra-billing-${kind.replace("_", "-")}-${manilaDate()}.csv`,
    );
  }

  const owedOf = new Map(
    bills.map((bill) => [
      bill.dealId,
      linesOf(bill).reduce<Owed>(
        (sum, line) => ({
          reservation: sum.reservation + line.owed.reservation,
          downpayment: sum.downpayment + line.owed.downpayment,
          balance: sum.balance + line.owed.balance,
        }),
        { reservation: 0, downpayment: 0, balance: 0 },
      ),
    ]),
  );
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
        ...owedHeadings,
        "Status",
      ],
      ...data.rows.map((row) => {
        const owed = owedOf.get(row.dealId);
        const sectioned = owed && bills.find((bill) => bill.dealId === row.dealId)?.sections.length;
        return [
          ...who(row),
          row.unitLabel ?? [row.unitCode, row.developmentName].filter(Boolean).join(" · "),
          row.total,
          row.total === null ? null : row.paid,
          // A bill from before lines has no schedule per line: only its whole balance is known.
          ...(sectioned
            ? owedCells(owed)
            : row.total === null
              ? [null, null, null, null]
              : [null, null, null, money(Math.max(0, Number(row.total) - Number(row.paid)))]),
          billStatusBadge[row.status as BillStatus]?.label ?? row.status,
        ];
      }),
      ...limitNote(data.rows.length, EXPORT_LIMIT),
    ],
    `vra-billing-${manilaDate()}.csv`,
  );
}
