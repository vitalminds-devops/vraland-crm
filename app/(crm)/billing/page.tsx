import { CircleDollarSign, Download, FileClock, ReceiptText, Wallet } from "lucide-react";
import { FilterChips } from "@/components/common/filter-chips";
import { ListToolbar } from "@/components/common/list-toolbar";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { StatCard, StatStrip } from "@/components/common/stat-card";
import { ButtonLink, buttonVariants } from "@/components/ui/button";
import { billStatusBadge, peso } from "@/features/billing/lib/format";
import {
  billStatuses,
  listBilling,
  type BillStatus,
} from "@/features/billing/queries/billing.queries";
import { BillingTable } from "@/features/billing/components/billing-table";
import { requirePagePermission } from "@/lib/permissions/authorization";

const PAGE_SIZE = 25;

/** "45 opportunities · 98 units & parking · 1 cancelled": what the Billed amount covers. */
function billedDetail(summary: { billed: number; billedInactive: number; billedLines: number }) {
  const active = summary.billed - summary.billedInactive;
  return [
    `${active.toLocaleString()} ${active === 1 ? "opportunity" : "opportunities"}`,
    `${summary.billedLines.toLocaleString()} units & parking`,
    summary.billedInactive > 0 && `${summary.billedInactive.toLocaleString()} lost or cancelled`,
  ]
    .filter(Boolean)
    .join(" · ");
}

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
        <StatStrip className="max-sm:order-last">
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
            detail={billedDetail(data.summary)}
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
        </StatStrip>

        <ListToolbar
          search={{
            value: q.search,
            label: "Search billing",
            placeholder: "Search contact, team lead, property, unit or code",
          }}
          keep={{ status }}
          chips={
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
          }
        />

        {data.rows.length ? (
          <>
            <BillingTable rows={data.rows} canManage={data.canManage} paged={pages > 1} />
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
