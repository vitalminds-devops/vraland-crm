import {
  BadgeCheck,
  CalendarCheck,
  CalendarClock,
  ChevronRight,
  CircleDollarSign,
  Download,
  Ticket,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { ListToolbar } from "@/components/common/list-toolbar";
import { ListCard, type ListCardTone } from "@/components/common/list-card";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { StatCard, StatStrip } from "@/components/common/stat-card";
import { ButtonLink, buttonVariants } from "@/components/ui/button";
import { RecordPaymentButton } from "@/features/billing/components/payment-dialogs";
import { calendarDate, peso } from "@/features/billing/lib/format";
import { paymentSuggestions } from "@/features/billing/lib/payment-suggestions";
import { listOpenBills, listPayments } from "@/features/billing/queries/billing.queries";
import {
  paymentClassificationLabels,
  paymentMethodLabels,
} from "@/features/billing/schemas/billing.schema";
import { formatContactName } from "@/features/contacts/lib/helpers";
import { requirePagePermission } from "@/lib/permissions/authorization";
import { canManageBilling } from "@/lib/permissions/policy";

const PAGE_SIZE = 25;

/** Each kind of payment's tile, in the brand colours. */
const classificationTile: Record<string, { icon: LucideIcon; tone: ListCardTone }> = {
  reservation: { icon: Ticket, tone: "purple" },
  monthly: { icon: CalendarClock, tone: "blue" },
  full_payment: { icon: BadgeCheck, tone: "navy" },
};
const otherTile = { icon: CircleDollarSign, tone: "gray" as const };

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
  searchParams: Promise<{ page?: string; search?: string; from?: string; to?: string }>;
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
  const kept = {
    ...(q.search ? { search: q.search } : {}),
    ...(from ? { from } : {}),
    ...(to ? { to } : {}),
  };
  const [data, openBills] = await Promise.all([
    listPayments({ page, pageSize: PAGE_SIZE, search: q.search, paidFrom: from, paidTo: to }),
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
            <ul className="space-y-3">
              {data.rows.map((row) => {
                const name = lead(row);
                const tile = classificationTile[row.classification] ?? otherTile;
                // Several units are saved as "A + B"; show the first and a count, full text on hover.
                const [firstUnit, ...moreUnits] = row.unitLabel.split(" + ");
                return (
                  <ListCard
                    key={row.id}
                    href={`/billing/${row.dealId}`}
                    label={`Open the bill for ${name}`}
                    icon={tile.icon}
                    tone={tile.tone}
                    title={name}
                    meta={[
                      `${
                        paymentClassificationLabels[
                          row.classification as keyof typeof paymentClassificationLabels
                        ] ?? row.classification
                      } · ${
                        paymentMethodLabels[row.method as keyof typeof paymentMethodLabels] ??
                        row.method
                      }`,
                      row.dealCode,
                      firstUnit && (
                        <span key="units" title={row.unitLabel}>
                          {firstUnit}
                          {moreUnits.length > 0 && ` +${moreUnits.length}`}
                        </span>
                      ),
                      row.brokerFirstName
                        ? `Team lead: ${row.brokerFirstName} ${row.brokerLastName ?? ""}`.trim()
                        : "No team lead",
                      row.referenceNo ? `Invoice no. ${row.referenceNo}` : "No invoice no.",
                    ]}
                    figure={{
                      value: (
                        <span className="text-[15px] font-semibold text-foreground">
                          {peso(row.amount)}
                        </span>
                      ),
                      note: `Paid ${calendarDate(row.paidOn)}`,
                    }}
                    actions={
                      <ButtonLink
                        href={`/billing/${row.dealId}`}
                        variant="secondary"
                        size="sm"
                        className="gap-1 bg-primary/10 text-primary hover:bg-primary/15"
                      >
                        Open bill
                        <ChevronRight aria-hidden="true" className="size-3.5" />
                      </ButtonLink>
                    }
                  />
                );
              })}
            </ul>
            <footer className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
              <span className="text-muted-foreground">
                Showing {data.rows.length} of {data.total.toLocaleString()}{" "}
                {data.total === 1 ? "payment" : "payments"}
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
