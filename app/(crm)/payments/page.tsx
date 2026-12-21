import {
  CalendarCheck,
  CalendarClock,
  ChevronRight,
  CircleDollarSign,
  Download,
  Ticket,
} from "lucide-react";
import Link from "next/link";
import { FilterChips } from "@/components/common/filter-chips";
import { ListToolbar } from "@/components/common/list-toolbar";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { DotBadge } from "@/components/ui/dot-badge";
import { StatCard, StatStrip } from "@/components/common/stat-card";
import { ButtonLink, buttonVariants } from "@/components/ui/button";
import { RecordPaymentButton } from "@/features/billing/components/payment-dialogs";
import { calendarDate, peso } from "@/features/billing/lib/format";
import { paymentTypeTone } from "@/features/billing/lib/payment-tone";
import { paymentSuggestions } from "@/features/billing/lib/payment-suggestions";
import { listOpenBills, listPayments } from "@/features/billing/queries/billing.queries";
import {
  paymentClassificationLabels,
  paymentClassifications,
  paymentMethodLabels,
} from "@/features/billing/schemas/billing.schema";
import { formatContactName } from "@/features/contacts/lib/helpers";
import { requirePagePermission } from "@/lib/permissions/authorization";
import { canManageBilling } from "@/lib/permissions/policy";
import { toCents } from "@/lib/utils/money";

const PAGE_SIZE = 25;

const lead = (row: { firstName: string | null; lastName: string | null }) =>
  row.firstName
    ? formatContactName({
        firstName: row.firstName,
        lastName: row.lastName ?? "",
      })
    : "—";

export default async function PaymentsPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    search?: string;
    from?: string;
    to?: string;
    type?: string;
  }>;
}) {
  // View billing reads payments; recording one needs Manage bills and payments too.
  const context = await requirePagePermission("billing.view");
  const canManage = canManageBilling(context);

  const q = await searchParams;
  const page = Math.max(1, Math.floor(Number(q.page) || 1));
  // A paid-on range, as the Dashboard's "Payments collected" links here with its period.
  const day = (value?: string) => (value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined);
  const from = day(q.from);
  const to = day(q.to);
  // One type of payment only, as Reservation; anything unknown shows them all.
  const type = paymentClassifications.find((value) => value === q.type);
  const kept = {
    ...(q.search ? { search: q.search } : {}),
    ...(type ? { type } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  };
  const [data, openBills] = await Promise.all([
    listPayments({
      page,
      pageSize: PAGE_SIZE,
      search: q.search,
      paidFrom: from,
      paidTo: to,
      type,
    }),
    canManage ? listOpenBills() : [],
  ]);
  const pages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const href = (next: number) =>
    `/payments?${new URLSearchParams({
      ...kept,
      ...(next > 1 ? { page: String(next) } : {}),
    }).toString()}`;

  return (
    <PageContainer>
      <PageHeader
        title="Payments"
        description="Payments recorded on bills"
        actions={
          <div className="flex flex-wrap gap-2">
            <a
              href={`/api/payments/export?${new URLSearchParams(kept)}`}
              className={buttonVariants({ variant: "secondary" })}
            >
              <Download aria-hidden="true" className="mr-2 h-4 w-4" />
              Export
            </a>
            {canManage && (
              <RecordPaymentButton
                bills={openBills.flatMap((bill) =>
                  // One choice per unit or parking slot still owing; a bill from before lines, whole.
                  (bill.lines.length ? bill.lines : [{ ...bill, id: undefined }]).map((line) => ({
                    id: line.id ?? bill.id,
                    billId: bill.id,
                    billItemId: line.id,
                    // First segment only ("Unit 1A"); the full label overflows the dialog.
                    label: `${lead(bill)} · ${line.unitLabel.split(/ · | \+ /)[0]} · ${peso(line.balance)}`,
                    balance: line.balance,
                    suggested: paymentSuggestions({
                      reservationFee: line.reservationFee,
                      monthlyAmortization: line.monthlyAmortization,
                      balance: Number(line.balance),
                      payments: [{ amount: line.reservationPaid, classification: "reservation" }],
                    }),
                  })),
                )}
              />
            )}
          </div>
        }
      />

      {/* The amount leads; how many payments sits underneath. */}
      <StatStrip className="mt-6">
        {(
          [
            ["Collected", data.summary.collected, data.summary.count, CircleDollarSign],
            ["This month", data.summary.thisMonth, data.summary.thisMonthCount, CalendarCheck],
            ["Reservation", data.summary.reservation, data.summary.reservationCount, Ticket],
            ["Monthly", data.summary.monthly, data.summary.monthlyCount, CalendarClock],
          ] as const
        ).map(([label, amount, payments, icon]) => (
          <StatCard
            key={label}
            label={label}
            value={peso(amount)}
            detail={`${payments.toLocaleString()} ${payments === 1 ? "payment" : "payments"}`}
            icon={icon}
          />
        ))}
      </StatStrip>

      <div className="mt-6 flex flex-col gap-6">
        <ListToolbar
          search={{
            value: q.search,
            label: "Search payments",
            placeholder: "Search contact, team lead, unit or invoice no.",
          }}
          keep={{ type, from, to }}
          chips={
            <FilterChips
              name="type"
              label="Payment type"
              allLabel="All payments"
              value={type}
              options={paymentClassifications.map((value) => ({
                value,
                label: paymentClassificationLabels[value],
                count:
                  value === "reservation"
                    ? data.summary.reservationCount
                    : value === "monthly"
                      ? data.summary.monthlyCount
                      : data.summary.count -
                        data.summary.reservationCount -
                        data.summary.monthlyCount,
              }))}
              query={{ search: q.search, from, to }}
            />
          }
        />
        {(from || to) && (
          <p className="-mt-3 text-[13px] text-muted-foreground">
            Paid {from ? calendarDate(from) : "until"}
            {from && to ? " – " : " "}
            {to ? calendarDate(to) : "onwards"} ·{" "}
            <Link
              href={`/payments${q.search ? `?${new URLSearchParams({ search: q.search })}` : ""}`}
              className="underline underline-offset-4 hover:text-foreground"
            >
              Clear
            </Link>
          </p>
        )}

        {data.rows.length ? (
          <>
            <ul className="divide-y divide-border/40 overflow-hidden rounded-xl border border-border/60 bg-card">
              {data.rows.map((row) => {
                const name = lead(row);
                // Several units are saved as "A + B"; show the first and a count, full text on hover.
                const [firstUnit, ...moreUnits] = row.unitLabel.split(" + ");
                return (
                  <li key={row.id}>
                    <Link
                      href={`/billing/${row.dealId}`}
                      aria-label={`Open the bill for ${name}`}
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none"
                    >
                      {/* Wider screens: one line of columns; phones stack amount, who, then how. */}
                      <div className="grid min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-0.5 sm:grid-cols-[6rem_minmax(0,1.4fr)_minmax(0,1fr)_8rem] sm:items-center">
                        <span className="order-2 text-right text-[12px] text-muted-foreground tabular-nums sm:order-none sm:text-left">
                          {calendarDate(row.paidOn)}
                        </span>
                        <div className="order-3 col-span-2 min-w-0 sm:order-none sm:col-span-1">
                          <p className="truncate text-[13px] font-medium">{name}</p>
                          <div className="flex min-w-0 items-center gap-1.5">
                            <DotBadge
                              tone={paymentTypeTone[row.classification] ?? "gray"}
                              className="shrink-0 px-1.5 py-0 text-[11px] leading-5"
                            >
                              {paymentClassificationLabels[
                                row.classification as keyof typeof paymentClassificationLabels
                              ] ?? row.classification}
                            </DotBadge>
                            {firstUnit && (
                              <span
                                title={row.unitLabel}
                                className="truncate text-[12px] text-muted-foreground"
                              >
                                {firstUnit}
                                {moreUnits.length > 0 && ` +${moreUnits.length}`}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="order-4 col-span-2 min-w-0 text-[12px] text-muted-foreground sm:order-none sm:col-span-1">
                          <p className="truncate text-foreground">
                            {[
                              paymentMethodLabels[row.method as keyof typeof paymentMethodLabels] ??
                                row.method,
                              row.referenceNo && `Invoice no. ${row.referenceNo}`,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                          <p className="truncate">
                            {[
                              row.dealCode,
                              row.brokerFirstName &&
                                `Team lead: ${row.brokerFirstName} ${row.brokerLastName ?? ""}`.trim(),
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                        </div>
                        <p className="order-1 text-[14px] font-semibold tabular-nums sm:order-none sm:text-right">
                          {peso(row.amount)}
                        </p>
                      </div>
                      <ChevronRight
                        aria-hidden="true"
                        className="size-4 shrink-0 text-muted-foreground"
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>
            <footer className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
              <span className="text-muted-foreground">
                Showing {data.rows.length} of {data.total.toLocaleString()}{" "}
                {data.total === 1 ? "payment" : "payments"} ·{" "}
                <span className="font-semibold text-foreground tabular-nums">
                  {peso(data.rows.reduce((sum, row) => sum + toCents(row.amount), 0) / 100)}
                </span>
              </span>
              <div className="flex gap-2">
                {page > 1 && (
                  <ButtonLink href={href(page - 1)} variant="secondary" size="sm">
                    Previous
                  </ButtonLink>
                )}
                {page < pages && (
                  <ButtonLink href={href(page + 1)} variant="secondary" size="sm">
                    Next
                  </ButtonLink>
                )}
              </div>
            </footer>
          </>
        ) : (
          <div className="grid min-h-48 place-items-center rounded-xl border border-border/60 bg-card px-6 text-center text-sm text-muted-foreground">
            {q.search ? "No payments match this search." : "No payments yet."}
          </div>
        )}
      </div>
    </PageContainer>
  );
}
