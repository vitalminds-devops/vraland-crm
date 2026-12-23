import {
  billLineKind,
  billLineKindLabels,
  parseBillLineKind,
} from "@/features/billing/lib/bill-line-kinds";
import { billStatusBadge } from "@/features/billing/lib/format";
import {
  nextDue,
  parseAsOf,
  agingLabel,
  paidADownpaymentMonth,
  scheduleAging,
  scheduleBalances,
} from "@/features/billing/lib/payment-schedule";
import {
  billStatuses,
  getDealBilling,
  listBilling,
  type BillStatus,
} from "@/features/billing/queries/billing.queries";
import { formatContactName } from "@/features/contacts/lib/helpers";
import { csvDate, csvMoney, csvResponse, limitNote, type CsvCell } from "@/lib/http/csv";
import { xlsxResponse } from "@/lib/http/xlsx";
import { getAuthorizationContext } from "@/lib/permissions/authorization";
import { canViewBilling } from "@/lib/permissions/policy";
import { manilaDate } from "@/lib/utils/manila-time";

// shortcut: one page of 10,000 opportunities; the file ends with a note when cut off.
const EXPORT_LIMIT = 10_000;
// shortcut: each bill's schedule is read with the bill page's own query, a few at a time; a bulk
// query would be faster if exports ever reach thousands of bills.
const AT_ONCE = 8;

type Owed = { reservation: number; downpayment: number; balance: number; months: number[] };
const money = (value: number) => csvMoney(value);
// Columns read left to right: who and what, where it stands, the money, then what is owed and
// what it is for. Total balance leads the owed columns; its parts follow, the downpayment spread
// over one column per month, as many as the longest schedule in the file.
const moneyHeadings = (months: number) => [
  "Total",
  "Paid",
  "Paid (%)",
  "Total balance",
  "Reservation balance",
  "Downpayment balance",
  ...Array.from({ length: months }, (_, index) => `Month ${index + 1}`),
  "Balance due",
];
const moneyCells = (total: number, paid: number, owed: Owed | null, months: number) => [
  money(total),
  money(paid),
  total > 0 ? `${Math.round((paid / total) * 100)}%` : null,
  // A bill from before lines has no schedule per line: only its whole balance is known.
  money(owed ? owed.reservation + owed.downpayment + owed.balance : Math.max(0, total - paid)),
  owed ? money(owed.reservation) : null,
  owed ? money(owed.downpayment) : null,
  // Each month still owed; blank past the end of a shorter schedule.
  ...Array.from({ length: months }, (_, index) =>
    owed && index < owed.months.length ? money(owed.months[index]) : null,
  ),
  owed ? money(owed.balance) : null,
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
  // Excel by default; `?format=csv` for a plain CSV.
  const send = (rows: CsvCell[][], name: string) =>
    params.get("format") === "csv"
      ? csvResponse(rows, `${name}.csv`)
      : xlsxResponse(rows, `${name}.xlsx`);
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
  // As of a chosen day (today by default): only payments made by then count, and overdue days
  // are counted to it, so a month-end aging can be run later.
  const asOf = parseAsOf(params.get("asOf"), manilaDate());
  const paidBy = (payments: (typeof bills)[number]["payments"]) =>
    payments
      .filter((payment) => payment.paidOn <= asOf)
      .reduce((sum, payment) => sum + Number(payment.amount), 0);
  for (const bill of bills) {
    bill.sections = bill.sections.map((section) => ({
      ...section,
      paid: paidBy(bill.payments.filter((payment) => payment.billItemId === section.id)).toFixed(2),
    }));
  }
  const paidOf = new Map(bills.map((bill) => [bill.dealId, paidBy(bill.payments)]));
  // Looked up by opportunity once, not searched for on every row.
  const billOf = new Map(bills.map((bill) => [bill.dealId, bill]));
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
      // The monthly downpayment as scheduled: every row but the reservation and the Balance.
      downpayment: section.schedule
        .filter((row) => row.label !== "Reservation" && row.label !== "Balance")
        .reduce((sum, row) => sum + Number(row.amount), 0),
    }));
  };
  const rowOf = new Map(data.rows.map((row) => [row.dealId, row]));
  const contactOf = (row: (typeof data.rows)[number]) =>
    row.contactId
      ? formatContactName({ firstName: row.firstName ?? "", lastName: row.lastName ?? "" })
      : row.title;
  const teamLeadOf = (row: (typeof data.rows)[number]) =>
    [row.brokerFirstName, row.brokerLastName].filter(Boolean).join(" ");
  // A to Z by contact, then opportunity, so a person is easy to find in the sheet.
  const byContact = <T extends (typeof data.rows)[number]>(rows: readonly T[]) =>
    [...rows].sort(
      (a, b) =>
        String(contactOf(a)).localeCompare(String(contactOf(b))) ||
        a.dealCode.localeCompare(b.dealCode),
    );
  // A line's own payment status, worded as the bill's.
  const lineStatus = (total: number, paid: number) =>
    paid <= 0 ? "Billed · unpaid" : paid >= total ? "Fully paid" : "Partially paid";
  // A billed row's status as of the date, from what was paid by then; unbilled rows keep theirs.
  const statusOf = (row: (typeof data.rows)[number]) =>
    row.total !== null && paidOf.has(row.dealId)
      ? lineStatus(Number(row.total), paidOf.get(row.dealId)!)
      : (billStatusBadge[row.status as BillStatus]?.label ?? row.status);

  if (kind) {
    const lines = byContact(bills.map((bill) => ({ ...rowOf.get(bill.dealId)!, bill }))).flatMap(
      ({ bill, ...row }) =>
        linesOf(bill)
          .filter((line) => line.kind === kind)
          .map((line) => ({ row, line })),
    );
    // As many month columns as the longest schedule here.
    const months = Math.max(0, ...lines.map(({ line }) => line.owed.months.length));
    return send(
      [
        [
          "Opportunity",
          "Contact",
          billLineKindLabels[kind],
          "Stage",
          "Status",
          "Assigned to",
          ...moneyHeadings(months),
        ],
        ...lines.map(({ row, line }): CsvCell[] => {
          const total = Number(line.section.total);
          const paid = Number(line.section.paid);
          return [
            row.dealCode,
            contactOf(row),
            line.section.label,
            row.stageName,
            lineStatus(total, paid),
            teamLeadOf(row),
            ...moneyCells(total, paid, line.owed, months),
          ];
        }),
        ...limitNote(data.rows.length, EXPORT_LIMIT),
      ],
      `vra-billing-${kind.replace("_", "-")}-${asOf}`,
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
          // Month 1 of every line together, then Month 2, and so on.
          months: Array.from(
            { length: Math.max(sum.months.length, line.owed.months.length) },
            (_, index) => (sum.months[index] ?? 0) + (line.owed.months[index] ?? 0),
          ),
        }),
        { reservation: 0, downpayment: 0, balance: 0, months: [] },
      ),
    ]),
  );
  const months = Math.max(0, ...[...owedOf.values()].map((owed) => owed.months.length));

  // Aging: every billed bill, what is still owed by days overdue on its schedule in 30-day steps, with a
  // totals row at the bottom.
  if (params.get("view") === "aging") {
    const agingOf = new Map(
      bills.map((bill) => {
        const sum = { notDue: 0, late: [] as number[], noSchedule: 0 };
        // A bill made before lines has no sections; it owes its total less what was paid.
        if (!bill.sections.length)
          sum.noSchedule = Math.max(0, Number(bill.total ?? 0) - paidBy(bill.payments));
        for (const section of bill.sections) {
          // A line without a schedule can't be aged: what it owes goes under No schedule.
          if (!section.schedule.length) {
            sum.noSchedule += Math.max(0, Number(section.total) - Number(section.paid));
            continue;
          }
          const aging = scheduleAging(section.schedule, section.paid, asOf);
          sum.notDue += aging.notDue;
          aging.late.forEach((owed, index) => (sum.late[index] = (sum.late[index] ?? 0) + owed));
        }
        return [bill.dealId, sum];
      }),
    );
    const billedRows = byContact(data.rows).filter((row) => agingOf.has(row.dealId));
    const allFigures = billedRows.map((row) => {
      const aging = agingOf.get(row.dealId)!;
      const overdue = aging.late.reduce((sum, owed) => sum + owed, 0);
      return {
        row,
        total: Number(row.total ?? 0),
        paid: paidOf.get(row.dealId) ?? Number(row.paid ?? 0),
        aging,
        overdue,
        balance: overdue + aging.notDue + aging.noSchedule,
      };
    });
    // `?late=1`: only bills with something overdue.
    const figures =
      params.get("late") === "1" ? allFigures.filter((figure) => figure.overdue > 0) : allFigures;
    // The No schedule column shows only when some bill needs it.
    const anyNoSchedule = figures.some((figure) => figure.aging.noSchedule > 0);
    // Nothing owed reads as an empty cell, so what is owed stands out; the totals row keeps 0.00.
    const owedCell = (value: number) => (value > 0.004 ? money(value) : null);
    // As many 30-day columns as the most overdue payment in the file needs.
    const steps = Math.max(0, ...figures.map((figure) => figure.aging.late.length));
    const lateIn = (figure: (typeof figures)[number], index: number) =>
      figure.aging.late[index] ?? 0;
    const sum = (pick: (figure: (typeof figures)[number]) => number) =>
      figures.reduce((total, figure) => total + pick(figure), 0);
    return send(
      [
        [
          "Opportunity",
          "Contact",
          "Units & parking",
          "Stage",
          "Status",
          "Assigned to",
          "Total",
          "Paid",
          "Not yet due",
          ...Array.from({ length: steps }, (_, index) => agingLabel(index)),
          ...(anyNoSchedule ? ["No schedule"] : []),
          "Total overdue",
          "Total balance",
        ],
        ...figures.map(({ row, total, paid, aging, overdue, balance }): CsvCell[] => [
          row.dealCode,
          contactOf(row),
          row.unitLabel ?? [row.unitCode, row.developmentName].filter(Boolean).join(" · "),
          row.stageName,
          statusOf(row),
          teamLeadOf(row),
          money(total),
          money(paid),
          owedCell(aging.notDue),
          ...Array.from({ length: steps }, (_, index) => owedCell(aging.late[index] ?? 0)),
          ...(anyNoSchedule ? [owedCell(aging.noSchedule)] : []),
          owedCell(overdue),
          owedCell(balance),
        ]),
        [
          "Total",
          `${figures.length} ${figures.length === 1 ? "bill" : "bills"}`,
          null,
          null,
          null,
          null,
          money(sum((f) => f.total)),
          money(sum((f) => f.paid)),
          money(sum((f) => f.aging.notDue)),
          ...Array.from({ length: steps }, (_, index) => money(sum((f) => lateIn(f, index)))),
          ...(anyNoSchedule ? [money(sum((f) => f.aging.noSchedule))] : []),
          money(sum((f) => f.overdue)),
          money(sum((f) => f.balance)),
        ],
        ...limitNote(data.rows.length, EXPORT_LIMIT),
      ],
      `vra-billing-aging${params.get("late") === "1" ? "-late" : ""}-${asOf}`,
    );
  }

  // Downpayments: bills with a downpayment month paid, each month what is still owed, DP 1 on.
  if (params.get("view") === "downpayment") {
    const dpOf = new Map(
      bills.map((bill) => [
        bill.dealId,
        linesOf(bill).reduce((sum, line) => sum + line.downpayment, 0),
      ]),
    );
    // Only bills with at least one downpayment month fully paid (fully paid ones too); the
    // reservation, or part of a month, isn't enough.
    const withDp = byContact(data.rows).filter((row) =>
      paidADownpaymentMonth(owedOf.get(row.dealId)?.months ?? []),
    );
    const dpMonths = Math.max(0, ...withDp.map((row) => owedOf.get(row.dealId)!.months.length));
    return send(
      [
        [
          "Opportunity",
          "Contact",
          "Units & parking",
          "Stage",
          "Status",
          "Assigned to",
          "Downpayment",
          "Downpayment paid",
          "Downpayment balance",
          ...Array.from({ length: dpMonths }, (_, index) => `DP ${index + 1}`),
        ],
        ...withDp.map((row): CsvCell[] => {
          const owed = owedOf.get(row.dealId)!;
          const scheduled = dpOf.get(row.dealId) ?? 0;
          return [
            row.dealCode,
            contactOf(row),
            row.unitLabel ?? [row.unitCode, row.developmentName].filter(Boolean).join(" · "),
            row.stageName,
            statusOf(row),
            teamLeadOf(row),
            money(scheduled),
            money(Math.max(0, scheduled - owed.downpayment)),
            money(owed.downpayment),
            // Blank past the end of a shorter schedule.
            ...Array.from({ length: dpMonths }, (_, index) =>
              index < owed.months.length ? money(owed.months[index]) : null,
            ),
          ];
        }),
        ...limitNote(data.rows.length, EXPORT_LIMIT),
      ],
      `vra-billing-downpayments-${asOf}`,
    );
  }
  // The earliest payment still owed across the bill's units and parking, and what is left on it.
  const nextDueOf = new Map(
    bills.map((bill) => {
      const owed = bill.sections
        .map((section) => nextDue(section.schedule, section.paid))
        .filter((due) => due !== null)
        .sort((a, b) => a.dueOn.localeCompare(b.dueOn));
      return [bill.dealId, owed[0] ?? null];
    }),
  );
  return send(
    [
      [
        "Opportunity",
        "Contact",
        "Units & parking",
        "Stage",
        "Status",
        "Assigned to",
        "Next due",
        "Next due amount",
        ...moneyHeadings(months),
      ],
      ...byContact(data.rows).map((row): CsvCell[] => {
        const owed = owedOf.get(row.dealId);
        const sectioned = billOf.get(row.dealId)?.sections.length;
        return [
          row.dealCode,
          contactOf(row),
          row.unitLabel ?? [row.unitCode, row.developmentName].filter(Boolean).join(" · "),
          row.stageName,
          statusOf(row),
          teamLeadOf(row),
          csvDate(nextDueOf.get(row.dealId)?.dueOn),
          nextDueOf.get(row.dealId) ? money(nextDueOf.get(row.dealId)!.amount) : null,
          // Not billed yet: no money to show.
          ...(row.total === null
            ? moneyHeadings(months).map(() => null)
            : moneyCells(
                Number(row.total),
                paidOf.get(row.dealId) ?? Number(row.paid),
                sectioned && owed ? owed : null,
                months,
              )),
        ];
      }),
      ...limitNote(data.rows.length, EXPORT_LIMIT),
    ],
    `vra-billing-${asOf}`,
  );
}
