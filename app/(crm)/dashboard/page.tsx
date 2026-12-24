import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { LayoutDashboard } from "lucide-react";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LeadExpiryList } from "@/features/dashboard/components/lead-expiry-list";
import { LEAD_EXPIRY_DAYS } from "@/features/deals/lib/lead-expiry";
import { StatCard, StatStrip } from "@/components/common/stat-card";
import { InventoryPanel } from "@/features/dashboard/components/inventory-panel";
import { ThisWeek } from "@/features/dashboard/components/this-week";
import { SalesByMonth } from "@/features/dashboard/components/dashboard-charts";
import { PipelinePanel } from "@/features/dashboard/components/pipeline-panel";
import { TeamSalesPanel } from "@/features/dashboard/components/team-sales-panel";
import { SalesByPerson } from "@/features/dashboard/components/sales-by-person";
import { getDashboardData } from "@/features/dashboard/queries/dashboard.queries";
import { formatMoneyShort } from "@/lib/utils/money";
import { requirePagePermission } from "@/lib/permissions/authorization";
import type { DataScope } from "@/lib/permissions/catalog";
import { cn } from "@/lib/utils/cn";
import { UrlParamSelect } from "@/components/common/url-param-select";
import { SegmentedLinks } from "@/components/common/segmented-links";
import { soldCount, soldCounts } from "@/features/dashboard/lib/sold-count";
import { dashboardPeriod, dashboardPeriods, periodStart } from "@/features/dashboard/lib/period";

/** A list panel, built as data so its position in the row can decide its span. */
/** One figure in the key figures strip. */
type Figure = Omit<ComponentProps<typeof StatCard>, "icon"> & { key: string };

type ListPanel = {
  key: string;
  title: string;
  description?: string;
  /** Set on lists that can run long; leaves short panels unconstrained. */
  scrollLabel?: string;
  /** A link on the right of the title, such as Calendar. */
  action?: ReactNode;
  body: ReactNode;
};

function scopePhrase(organizationWide: boolean, scope: DataScope) {
  if (organizationWide) return "across the organization";
  switch (scope) {
    case "broker_team":
      return "across your team";
    case "own":
      return "your records";
    default:
      return "within your access";
  }
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    period?: string | string[];
    sold?: string | string[];
    sales?: string | string[];
    closed?: string | string[];
    monthly?: string | string[];
  }>;
}) {
  await requirePagePermission("dashboard.view");
  const now = new Date();
  const params = await searchParams;
  const period = dashboardPeriod(params.period, now);
  const sold = soldCount(params.sold);
  const sales = soldCount(params.sales);
  const closed = soldCount(params.closed);
  const monthly = soldCount(params.monthly);
  const data = await getDashboardData(period, sold, sales, closed, monthly);
  // A Count as sold switch's choices, each keeping the dashboard's other choices.
  const soldSwitch = (name: "sold" | "sales" | "closed" | "monthly", value: string) =>
    soldCounts.map((option) => ({
      href: `/dashboard?${new URLSearchParams({ period: String(period), sold, sales, closed, monthly, [name]: option.id })}`,
      label: option.label,
      active: option.id === value,
    }));
  const { sections } = data;
  const where = scopePhrase(data.organizationWide, data.scope);

  const count = (n: number, one: string, many: string) =>
    `${n.toLocaleString()} ${n === 1 ? one : many}`;
  const money = (amount: number) => formatMoneyShort(amount, data.currency) ?? "";
  // "Dec" and "1 Dec" for this month, "2026" and "1 Jan" for this year, in Manila time.
  const from = periodStart(period, now);
  const short = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "Asia/Manila" }).format(from);
  const monthName = period === "month" ? short({ month: "short" }) : short({ year: "numeric" });
  // A chosen year counts all of it; the running periods count since they began.
  const periodDetail =
    typeof period === "number" ? `in ${period}` : `since 1 ${short({ month: "short" })}`;
  const figureGroups: { key: string; label: string; figures: Figure[] }[] = [
    {
      key: "payments",
      label: "Payments",
      // Money is billing data: shown only with the payment figures.
      figures: sections.kpis.collected
        ? [
            {
              key: "expected",
              label: "Expected",
              qualifier: "all time",
              value: money(data.kpis.expected),
              detail: `${money(data.kpis.expectedLeft)} left to collect`,
              href: "/billing",
            },
            {
              key: "collectedAll",
              label: "Payments collected",
              qualifier: "all time",
              value: money(data.kpis.collectedAll),
              detail: count(data.kpis.collectedAllPayments, "payment", "payments"),
              href: "/payments",
            },
            {
              key: "collected",
              label: "Payments collected",
              qualifier: monthName,
              value: money(data.kpis.collected),
              detail: count(data.kpis.payments, "payment", "payments"),
              // The same days the figure counts.
              href: `/payments?${new URLSearchParams(data.periodDays)}`,
            },
          ]
        : [],
    },
    {
      key: "contacts",
      label: "Contacts",
      figures: sections.kpis.leads
        ? [
            {
              key: "activeContacts",
              label: "Active contacts",
              value: data.kpis.activeLeads.toLocaleString(),
              detail: "not yet converted",
              href: "/contacts",
            },
            {
              key: "newContacts",
              label: "New contacts",
              qualifier: monthName,
              value: data.kpis.newContacts.toLocaleString(),
              detail: periodDetail,
              // Newest first; the list has no date filter and leaves archived contacts out.
              href: "/contacts?sort=createdAt&dir=desc",
            },
          ]
        : [],
    },
  ];
  const figureCount = figureGroups.reduce((sum, group) => sum + group.figures.length, 0);
  const showInventory = sections.kpis.properties || sections.inventory;

  const showPriorities = sections.tasks || sections.viewings;
  // Each entry is `false` when its permission is missing, which the filter drops.
  const listCandidates: (ListPanel | false)[] = [
    (showPriorities || sections.taskLoad) && {
      key: "thisWeek",
      title: "This week",
      action: data.canOpenCalendar && (
        <Link
          href="/calendar"
          className="rounded-sm text-[13px] text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        >
          Calendar →
        </Link>
      ),
      body: (
        <ThisWeek
          items={showPriorities ? data.priorities : null}
          more={data.moreAgenda}
          load={sections.taskLoad ? data.taskLoad : null}
          now={new Date()}
        />
      ),
    },
    // Beside This week: what is open and what closed.
    sections.pipeline && {
      key: "pipeline",
      title: "Pipeline",
      action: (
        <div className="flex items-center gap-3">
          <SegmentedLinks label="Count as sold" options={soldSwitch("closed", closed)} />
          <Link
            href="/pipeline"
            className="rounded-sm text-[13px] text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            View pipeline →
          </Link>
        </div>
      ),
      body: (
        <PipelinePanel
          data={data.pipeline}
          currency={data.currency}
          wonLabel={closed === "all" ? "Sold" : "Won"}
        />
      ),
    },
    showInventory && {
      key: "inventory",
      title: "Properties",
      action: (
        <div className="flex items-center gap-3">
          <SegmentedLinks label="Count as sold" options={soldSwitch("sold", sold)} />
          <Link
            href="/properties"
            className="rounded-sm text-[13px] text-muted-foreground underline underline-offset-4 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            Properties →
          </Link>
        </div>
      ),
      body: (
        <InventoryPanel
          kpis={sections.kpis.properties ? data.kpis : null}
          soldByType={data.soldByType}
          properties={sections.inventory ? data.propertyUnits : null}
        />
      ),
    },
    data.team != null && {
      key: "team",
      title: "Sales by role",
      action: (
        <div className="flex items-center gap-3">
          <SegmentedLinks label="Count as sales" options={soldSwitch("sales", sales)} />
          <span className="text-[12.5px] text-muted-foreground">{monthName}</span>
        </div>
      ),
      scrollLabel: "Sales by role",
      body: <TeamSalesPanel rows={data.team} currency={data.currency} />,
    },
    data.sellers != null && {
      key: "sellers",
      title: "Sales by person",
      action: <span className="text-[12.5px] text-muted-foreground">{monthName}</span>,
      scrollLabel: "Sales by person",
      body: <SalesByPerson rows={data.sellers} currency={data.currency} />,
    },
    sections.closings && {
      key: "leads",
      title: "Leads expiring",
      action: (
        <span className="text-[12.5px] text-muted-foreground">{LEAD_EXPIRY_DAYS}-day hold</span>
      ),
      body: <LeadExpiryList items={data.leads} />,
    },
  ];
  const listPanels = listCandidates.filter((panel): panel is ListPanel => Boolean(panel));

  const panelCount = Number(sections.revenue) + figureCount + listPanels.length;

  return (
    <PageContainer>
      <PageHeader
        title="Dashboard"
        description={where.charAt(0).toUpperCase() + where.slice(1)}
        actions={
          <UrlParamSelect
            name="period"
            label="Period"
            options={dashboardPeriods(now)}
            value={String(period)}
          />
        }
      />

      {panelCount === 0 ? (
        <Card className="mt-6 px-6 py-12 text-center">
          <div className="mx-auto grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
            <LayoutDashboard aria-hidden="true" className="size-5" />
          </div>
          <h2 className="mt-4 text-[15px] font-semibold">No dashboard panels for your role</h2>
          <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-muted-foreground">
            Ask an Administrator for access.
          </p>
        </Card>
      ) : (
        <div className="space-y-4 sm:space-y-5">
          {figureCount > 0 && (
            <StatStrip label="Key figures">
              {figureGroups.flatMap((group) =>
                group.figures.map(({ key, ...figure }) => <StatCard key={key} {...figure} />),
              )}
            </StatStrip>
          )}

          {listPanels.length > 0 && (
            <div className={cn("grid gap-4 sm:gap-5", listPanels.length > 1 && "xl:grid-cols-2")}>
              {listPanels.map((panel, index) => (
                <Section
                  key={panel.key}
                  title={panel.title}
                  description={panel.description}
                  scrollLabel={panel.scrollLabel}
                  action={panel.action}
                  className={cn(
                    listPanels.length > 1 &&
                      listPanels.length % 2 === 1 &&
                      index === listPanels.length - 1 &&
                      "xl:col-span-2",
                  )}
                >
                  {panel.body}
                </Section>
              ))}
            </div>
          )}

          {sections.revenue && (
            <Section
              title="Sales by month"
              action={
                <div className="flex items-center gap-3">
                  <SegmentedLinks label="Count as sold" options={soldSwitch("monthly", monthly)} />
                  <span className="text-[12.5px] text-muted-foreground">
                    Sale value, not payments
                  </span>
                </div>
              }
            >
              <SalesByMonth data={data.revenueSeries} currency={data.currency} />
            </Section>
          )}
        </div>
      )}
    </PageContainer>
  );
}

function Section({
  title,
  description,
  scrollLabel,
  action,
  className,
  children,
}: {
  title: string;
  description?: string;
  scrollLabel?: string;
  action?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Card className={cn("@container", className)}>
      <CardHeader className="space-y-1.5 px-4 pt-4 pb-3 sm:px-5 sm:pt-5">
        <div className="flex items-center justify-between gap-3">
          <CardTitle className="text-[14px]">{title}</CardTitle>
          {action}
        </div>
        {description && (
          <CardDescription className="max-w-prose leading-relaxed">{description}</CardDescription>
        )}
      </CardHeader>
      <CardContent className="p-4 sm:p-5">
        {scrollLabel ? (
          <div
            className="max-h-96 overflow-auto pr-1 focus-visible:rounded-md focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
            role="region"
            tabIndex={0}
            aria-label={scrollLabel}
          >
            {children}
          </div>
        ) : (
          children
        )}
      </CardContent>
    </Card>
  );
}
