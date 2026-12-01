import {
  ChevronRight,
  CircleDollarSign,
  Download,
  FileClock,
  ReceiptText,
  Search,
  Wallet,
} from "lucide-react";
import { FilterChips } from "@/components/common/filter-chips";
import { FilterForm } from "@/components/common/filter-form";
import { ListCard, type ListCardTone } from "@/components/common/list-card";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { StatCard } from "@/components/common/stat-card";
import { ButtonLink, buttonVariants } from "@/components/ui/button";
import { DotBadge } from "@/components/ui/dot-badge";
import { Input } from "@/components/ui/input";
import { billStatusBadge, peso } from "@/features/billing/lib/format";
import {
  billStatuses,
  listBilling,
  type BillStatus,
} from "@/features/billing/queries/billing.queries";
import { formatContactName } from "@/features/contacts/lib/helpers";
import { RecordPaymentButton } from "@/features/billing/components/payment-dialogs";
import { requirePagePermission } from "@/lib/permissions/authorization";

const PAGE_SIZE = 25;

/** The icon tile's colour for each bill status. */
const statusTone: Record<BillStatus, ListCardTone> = {
  unbilled: "gray",
  unpaid: "amber",
  partial: "blue",
  paid: "green",
};
const input = "rounded-md border bg-background px-3 py-2 text-sm";

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string; status?: string }>;
}) {
  await requirePagePermission("billing.view");

  const q = await searchParams;
  const status = (billStatuses as readonly string[]).includes(q.status ?? "")
    ? (q.status as BillStatus)
    : undefined;
  const page = Math.max(1, Math.floor(Number(q.page) || 1));
  const data = await listBilling({
    page,
    pageSize: PAGE_SIZE,
    search: q.search,
    status,
  });
  const pages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const balance = Number(data.summary.billedAmount) - Number(data.summary.collected);

  const href = (next: { page?: number; status?: string }) =>
    `/billing?${new URLSearchParams({
      ...(q.search ? { search: q.search } : {}),
      ...((next.status ?? status) ? { status: next.status ?? status! } : {}),
      ...(next.page && next.page > 1 ? { page: String(next.page) } : {}),
    }).toString()}`;

  return (
    <PageContainer>
      <PageHeader
        title="Billing"
        description={
          data.canManage
            ? "Create bills, track balances and record payments."
            : "Bills for your leads"
        }
        actions={
          <a
            href={`/api/billing/export?${new URLSearchParams({ ...(q.search ? { search: q.search } : {}), ...(status ? { status } : {}) }).toString()}`}
            className={buttonVariants({ variant: "secondary" })}
          >
            <Download aria-hidden="true" className="mr-2 h-4 w-4" />
            Export
          </a>
        }
      />

      {/* On phones the bill list comes first; the totals follow it. */}
      <div className="mt-6 flex flex-col gap-6">
        <div className="grid gap-4 max-sm:order-last sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Not billed"
            value={data.summary.unbilled.toLocaleString()}
            detail="Opportunities with no bill yet."
            icon={FileClock}
            href={href({ status: "unbilled" })}
            active={status === "unbilled"}
          />
          <StatCard
            label="Billed"
            value={peso(data.summary.billedAmount)}
            detail={`${data.summary.billed.toLocaleString()} ${data.summary.billed === 1 ? "bill" : "bills"} issued.`}
            icon={ReceiptText}
          />
          <StatCard
            label="Collected"
            value={peso(data.summary.collected)}
            detail="Payments recorded against bills."
            icon={CircleDollarSign}
          />
          <StatCard
            label="Balance"
            value={peso(balance)}
            detail="Billed but not yet paid."
            icon={Wallet}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <FilterForm className="flex min-w-0 flex-1 basis-72 gap-2">
            {status && <input type="hidden" name="status" value={status} />}
            <label className="relative min-w-0 flex-1">
              <Search
                aria-hidden="true"
                className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                name="search"
                defaultValue={q.search}
                placeholder="Search contact, broker, property, unit or code"
                aria-label="Search billing"
                className={`${input} bg-card pl-9`}
              />
            </label>
          </FilterForm>
          <FilterChips
            name="status"
            label="Filter bills by status"
            allLabel="All bills"
            value={status}
            options={billStatuses.map((value) => ({
              value,
              label: billStatusBadge[value].label,
              count: data.counts[value],
            }))}
            query={{ search: q.search }}
          />
        </div>

        {data.rows.length ? (
          <>
            <ul className="space-y-3">
              {data.rows.map((row) => {
                const badge = billStatusBadge[row.status];
                const total = row.total === null ? null : Number(row.total);
                const remaining = total === null ? null : Math.max(0, total - Number(row.paid));
                const name = row.contactId
                  ? formatContactName({
                      firstName: row.firstName ?? "",
                      lastName: row.lastName ?? "",
                    })
                  : row.title;
                const units =
                  row.unitLabel ??
                  ([row.unitCode, row.developmentName].filter(Boolean).join(" · ") || null);
                // Several units are saved as "A + B"; show the first and a count, full text on hover.
                const [firstUnit, ...moreUnits] = units?.split(" + ") ?? [];
                const broker =
                  [row.brokerFirstName, row.brokerLastName].filter(Boolean).join(" ") ||
                  "Unassigned";
                const creates = data.canManage && row.status === "unbilled";
                return (
                  <ListCard
                    key={row.dealId}
                    href={`/billing/${row.dealId}`}
                    label={`Open the bill for ${name}`}
                    icon={ReceiptText}
                    tone={statusTone[row.status]}
                    title={name}
                    badge={<DotBadge tone={badge.tone}>{badge.label}</DotBadge>}
                    meta={[
                      `${row.dealCode} · ${row.stageName}`,
                      firstUnit && (
                        <span key="units" title={units ?? undefined}>
                          {firstUnit}
                          {moreUnits.length > 0 && ` +${moreUnits.length}`}
                        </span>
                      ),
                      `Broker: ${broker}`,
                    ]}
                    figure={
                      total === null
                        ? { value: "Not billed yet" }
                        : {
                            value: (
                              <>
                                <span className="text-[15px] font-semibold text-foreground">
                                  {peso(row.paid)}
                                </span>{" "}
                                of {peso(total)}
                              </>
                            ),
                            progress: total > 0 ? Number(row.paid) / total : 0,
                            note:
                              remaining && remaining > 0 ? (
                                <span className="text-rose-600 dark:text-rose-400">
                                  {peso(remaining)} left
                                </span>
                              ) : (
                                "Fully paid"
                              ),
                          }
                    }
                    actions={
                      <>
                        {data.canManage && row.billId && remaining !== null && remaining > 0 && (
                          <RecordPaymentButton
                            billId={row.billId}
                            balance={String(remaining)}
                            size="sm"
                          />
                        )}
                        <ButtonLink
                          href={`/billing/${row.dealId}`}
                          variant={creates ? "primary" : "secondary"}
                          size="sm"
                          className={
                            creates
                              ? undefined
                              : "gap-1 bg-primary/10 text-primary hover:bg-primary/15"
                          }
                        >
                          {creates ? "Create bill" : "Open"}
                          {!creates && <ChevronRight aria-hidden="true" className="size-3.5" />}
                        </ButtonLink>
                      </>
                    }
                  />
                );
              })}
            </ul>
            <footer className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
              <span className="text-muted-foreground">
                Showing {data.rows.length} of {data.total.toLocaleString()}{" "}
                {data.total === 1 ? "opportunity" : "opportunities"}
              </span>
              <div className="flex gap-2">
                {page > 1 && (
                  <ButtonLink href={href({ page: page - 1 })} variant="secondary" size="sm">
                    Previous
                  </ButtonLink>
                )}
                {page < pages && (
                  <ButtonLink href={href({ page: page + 1 })} variant="secondary" size="sm">
                    Next
                  </ButtonLink>
                )}
              </div>
            </footer>
          </>
        ) : (
          <div className="grid min-h-48 place-items-center rounded-xl border border-border/60 bg-card px-6 text-center text-sm text-muted-foreground">
            {q.search || status ? "No opportunities match these filters." : "No opportunities yet."}
          </div>
        )}
      </div>
    </PageContainer>
  );
}
