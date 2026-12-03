import { ChevronRight, Columns3, Download, Handshake } from "lucide-react";
import { ListToolbar } from "@/components/common/list-toolbar";
import { ListCard, type ListCardTone } from "@/components/common/list-card";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { ButtonLink, buttonVariants } from "@/components/ui/button";
import { DotBadge, type DotBadgeTone } from "@/components/ui/dot-badge";
import { formatDate } from "@/features/contacts/lib/helpers";
import { listDeals } from "@/features/deals/queries/deal.queries";
import { dealLabel, dealStatusLabel, dealTypeLabel } from "@/features/deals/lib/deal-label";
import { requirePagePermission } from "@/lib/permissions/authorization";
import { hasPermission } from "@/lib/permissions/policy";
import { formatMoney } from "@/lib/utils/money";

/** The icon tile's and badge's colour for each opportunity status. */
/** Valid for both the tile and the badge. */
const statusTone: Record<string, ListCardTone & DotBadgeTone> = {
  open: "blue",
  won: "green",
  lost: "red",
  cancelled: "gray",
};

export default async function DealListPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    search?: string;
    status?: string;
    stage?: string;
  }>;
}) {
  const context = await requirePagePermission("deals.view");
  const canExport = hasPermission(context, "deals.export");
  const q = await searchParams;
  const page = Math.max(1, Number(q.page) || 1);
  const data = await listDeals({
    page,
    search: q.search,
    status: q.status,
    stage: q.stage,
  });
  const filters = {
    ...(q.search ? { search: q.search } : {}),
    ...(q.stage ? { stage: q.stage } : {}),
    ...(q.status ? { status: q.status } : {}),
  };
  const pageHref = (target: number) =>
    `/pipeline/list?${new URLSearchParams({ ...filters, page: String(target) }).toString()}`;
  return (
    <PageContainer>
      <PageHeader
        title="Opportunity list"
        description="Every lead and opportunity."
        actions={
          <div className="flex flex-wrap gap-2">
            {canExport && (
              <a
                href={`/api/deals/export?${new URLSearchParams(filters).toString()}`}
                className={buttonVariants({ variant: "secondary" })}
              >
                <Download aria-hidden="true" className="size-4" />
                Export
              </a>
            )}
            <ButtonLink href="/pipeline" variant="secondary">
              <Columns3 className="size-4" />
              Kanban
            </ButtonLink>
          </div>
        }
      />
      <div className="mt-6 flex flex-col gap-6">
        <ListToolbar
          search={{
            value: q.search,
            label: "Search opportunities",
            placeholder: "Search development or code",
          }}
          selects={[
            {
              name: "stage",
              label: "Stage",
              value: q.stage,
              allLabel: "All stages",
              options: data.stages.map((v) => ({ value: v.id, label: v.name })),
              width: "w-44",
            },
            {
              name: "status",
              label: "Status",
              value: q.status,
              allLabel: "All statuses",
              options: [
                { value: "open", label: "Open" },
                { value: "won", label: "Won" },
                { value: "lost", label: "Lost" },
              ],
            },
          ]}
        />
        {data.rows.length ? (
          <>
            <ul className="space-y-3">
              {data.rows.map((d) => {
                const label = dealLabel(d);
                const tone = statusTone[d.status] ?? "gray";
                const agent = d.agentFirstName
                  ? `${d.agentFirstName} ${d.agentLastName ?? ""}`.trim()
                  : "Unassigned";
                return (
                  <ListCard
                    key={d.id}
                    href={`/deals/${d.id}`}
                    label={`Open ${label}`}
                    icon={Handshake}
                    tone={tone}
                    title={label}
                    badge={<DotBadge tone={tone}>{dealStatusLabel(d.status)}</DotBadge>}
                    meta={[
                      `${d.code} · ${d.stageName}`,
                      dealTypeLabel(d.dealType),
                      `Assigned to: ${agent}`,
                    ]}
                    figure={{
                      value: (
                        <span className="text-[15px] font-semibold text-foreground">
                          {formatMoney(d.amount, d.currency) ?? "No value yet"}
                        </span>
                      ),
                      aside: `${Number(d.probability)}%`,
                      progress: Number(d.probability) / 100,
                      note: d.expectedCloseDate
                        ? `Closes ${formatDate(d.expectedCloseDate)}`
                        : "No close date",
                    }}
                    actions={
                      <ButtonLink
                        href={`/deals/${d.id}`}
                        variant="secondary"
                        size="sm"
                        className="gap-1 bg-primary/10 text-primary hover:bg-primary/15"
                      >
                        Open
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
                {data.total === 1 ? "opportunity" : "opportunities"}
              </span>
              <div className="flex gap-2">
                {page > 1 && (
                  <ButtonLink href={pageHref(page - 1)} variant="secondary" size="sm">
                    Previous
                  </ButtonLink>
                )}
                {page < data.pages && (
                  <ButtonLink href={pageHref(page + 1)} variant="secondary" size="sm">
                    Next
                  </ButtonLink>
                )}
              </div>
            </footer>
          </>
        ) : (
          <div className="grid min-h-48 place-items-center rounded-xl border border-border/60 bg-card px-6 text-center text-sm text-muted-foreground">
            {q.search || q.stage || q.status
              ? "No opportunities match these filters."
              : "No opportunities yet."}
          </div>
        )}
      </div>
    </PageContainer>
  );
}
