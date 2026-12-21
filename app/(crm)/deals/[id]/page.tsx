import Link from "next/link";
import { notFound } from "next/navigation";
import { FileDown } from "lucide-react";
import { formatAmount } from "@/lib/utils/money";
import { Button, buttonVariants } from "@/components/ui/button";
import { BackButton } from "@/components/common/back-button";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { LinkTabs } from "@/components/common/link-tabs";
import { activityMarker } from "@/components/common/activity-marker";
import { Timeline } from "@/components/common/timeline";
import { formatContactName } from "@/features/contacts";
import { Panel } from "@/components/ui/panel";
import { DealActions } from "@/features/deals/components/deal-actions";
import { StageHistory } from "@/features/deals/components/stage-history";
import { ReassignAgentButton } from "@/features/deals/components/reassign-agent-button";
import {
  AddOpportunityButton,
  ChangeUnitsButton,
} from "@/features/deals/components/opportunity-units";
import { DealDetailsCard } from "@/features/deals/components/deal-details-card";
import { DealSummaryPanel } from "@/features/deals/components/deal-summary-panel";
import { DealUnitsPanel } from "@/features/deals/components/deal-units-panel";
import { getDeal, getDealOptions } from "@/features/deals/queries/deal.queries";
import {
  dealTabHref,
  dealTabs,
  humanize,
  parseDealTab,
  personName,
} from "@/features/deals/lib/deal-tabs";
import { requirePagePermission } from "@/lib/permissions/authorization";
import { hasPermission } from "@/lib/permissions/policy";
import { RecalculateCommissionButton } from "@/features/deals/components/recalculate-commission-button";

export default async function DealPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ opportunityDraft?: string; tab?: string | string[] }>;
}) {
  const { id } = await params;
  const context = await requirePagePermission("deals.view");
  const canRecalculate = hasPermission(context, "settings.commissions");
  const [data, options] = await Promise.all([getDeal(id), getDealOptions()]);
  if (!data) notFound();
  const d = data.deal;
  const { opportunityDraft, tab: tabParam } = await searchParams;
  const tab = parseDealTab(tabParam);

  const activity = data.activities.filter((a) => a.activityType !== "deal.stage_changed");

  const place = [
    data.developmentName,
    data.propertyTitle !== data.developmentName && data.propertyTitle,
  ]
    .filter(Boolean)
    .join(", ");
  const contact = data.contacts.find((v) => v.isPrimary) ?? data.contacts[0];
  const stageHistory = (limit?: number) =>
    data.history.length ? (
      <StageHistory
        limit={limit}
        currentStage={data.stageName}
        changes={data.history.map((v) => ({
          ...v,
          by: personName(v.firstName, v.lastName) ?? "System",
        }))}
      />
    ) : (
      <Empty>No stage changes yet.</Empty>
    );

  return (
    <PageContainer>
      {/* The shared header leaves a wide gap under its actions; the tabs sit closer. */}
      <div className="[&>div]:pb-3">
        <PageHeader
          title={contact ? formatContactName(contact) : d.title}
          description={[d.dealCode, place, data.stageName].filter(Boolean).join(" · ")}
          actions={
            <>
              {data.canUpdate || data.canChangeStage || data.canDelete ? (
                <DealActions
                  resumeOpportunityId={opportunityDraft}
                  lostReasons={options.lostReasons}
                  dealId={id}
                  dealTitle={d.title}
                  currentStageId={d.stageId}
                  reservationPaid={data.reservationPaid}
                  firstMonthPaid={data.firstMonthPaid}
                  stages={options.stages}
                  canChangeStage={data.canChangeStage}
                  canDelete={data.canDelete}
                  canApproveStageChange={data.canApproveStageChange}
                  canMoveBack={data.canMoveBack}
                  userRole={data.userRole}
                  reassign={
                    data.canReassignAgent
                      ? { currentAgentId: d.agentUserId, agents: options.agents }
                      : undefined
                  }
                />
              ) : (
                data.canReassignAgent && (
                  <ReassignAgentButton
                    dealId={id}
                    currentAgentId={d.agentUserId}
                    agents={options.agents}
                  />
                )
              )}
              {data.ctsReady &&
                hasPermission(context, "billing.view") &&
                (data.hasBill ? (
                  <Link
                    href={`/deals/${id}/cts`}
                    className={buttonVariants({ variant: "secondary", className: "gap-2" })}
                  >
                    <FileDown aria-hidden="true" className="size-4" />
                    Generate CTS
                  </Link>
                ) : (
                  <Button
                    variant="secondary"
                    disabled
                    title="Make the bill first"
                    className="gap-2"
                  >
                    <FileDown aria-hidden="true" className="size-4" />
                    Generate CTS
                  </Button>
                ))}
              <BackButton fallbackHref="/pipeline" label="Back to pipeline" />
            </>
          }
        />
      </div>
      <div className="space-y-3">
        <LinkTabs
          label="Opportunity"
          tabs={dealTabs.map((item) => ({
            href: dealTabHref(id, item.id),
            label: item.label,
            active: item.id === tab,
            count: item.id === "tasks" && data.tasks.length ? data.tasks.length : undefined,
          }))}
        />
        <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <div className="min-w-0 space-y-3">
            {tab === "overview" && (
              <>
                <DealSummaryPanel data={data} />
                <Panel
                  flush={data.history.length > 0}
                  title={data.history.length ? undefined : "Stage history"}
                >
                  {stageHistory(3)}
                  {data.history.length > 3 && (
                    <Link
                      href={dealTabHref(id, "history")}
                      className="block border-t border-border/40 px-4 py-2.5 text-center text-[13px] text-primary hover:underline"
                    >
                      View all
                    </Link>
                  )}
                </Panel>
                <DealUnitsPanel
                  data={data}
                  actions={
                    <>
                      {data.canChangeStage &&
                        data.canUpdate &&
                        data.stageSlug !== "leads" &&
                        !data.stageClosed && <ChangeUnitsButton dealId={id} />}
                      {data.canCreate && data.contacts.length > 0 && data.stageSlug !== "leads" && (
                        <AddOpportunityButton dealId={id} />
                      )}
                    </>
                  }
                />
              </>
            )}
            {tab === "history" && (
              <>
                <Panel
                  flush={data.history.length > 0}
                  title={data.history.length ? undefined : "Stage history"}
                >
                  {stageHistory()}
                </Panel>
                <Panel
                  title="Activity"
                  meta={activity.length ? count(activity.length, "entry", "entries") : undefined}
                  flush={activity.length > 0}
                >
                  {activity.length ? (
                    <Timeline
                      entries={activity.map((v) => ({
                        id: v.id,
                        at: v.createdAt,
                        ...activityMarker(v.activityType),
                        title: v.summary,
                      }))}
                    />
                  ) : (
                    <Empty>No activity yet.</Empty>
                  )}
                </Panel>
              </>
            )}
            {tab === "tasks" && (
              <Panel title="Tasks" flush={data.tasks.length > 0}>
                {data.tasks.length ? (
                  <ul className="divide-y divide-border/40">
                    {data.tasks.map((v) => (
                      <li key={v.id} className="px-4 py-3">
                        <p className="text-[13px] font-medium">{v.title}</p>
                        <p className="text-[12px] text-muted-foreground">
                          {humanize(v.status)} · {v.dueAt ? formatDateTime(v.dueAt) : "No due date"}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty>No tasks yet.</Empty>
                )}
              </Panel>
            )}
          </div>
          <div className="min-w-0 space-y-3">
            <DealDetailsCard data={data} />
            {/* A reopened won deal keeps the commission from its first win; say where it came from. */}
            {(d.status === "won" || data.commissions.length > 0) && (
              <Panel
                title="Commission"
                meta={d.status !== "won" ? "From the first win" : undefined}
                actions={
                  d.status === "won" &&
                  canRecalculate && <RecalculateCommissionButton dealId={d.id} />
                }
                flush={data.commissions.length > 0}
              >
                {data.commissions.length ? (
                  <ul className="divide-y divide-border/40">
                    {data.commissions.map((v) => (
                      <li
                        key={v.id}
                        className="flex items-baseline justify-between gap-3 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-[13px] font-medium">
                            {personName(v.firstName, v.lastName)}
                          </p>
                          <p className="text-[12px] text-muted-foreground">
                            {v.roleName} · {Number(v.rate)}%
                          </p>
                        </div>
                        <p className="text-[13px] font-semibold tabular-nums">
                          {money(v.amount, d.currency)}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty>No commission set.</Empty>
                )}
              </Panel>
            )}
          </div>
        </div>
      </div>
    </PageContainer>
  );
}

/** A panel's only content when it has nothing to list. */
function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-2 text-center text-[13px] text-muted-foreground">{children}</p>;
}

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The one date-time format used on this page. */
function formatDateTime(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(date);
}

/** An amount as the opportunity shows it, two decimals; null when none is set. */
const money = (v: string | null, c: string) => (v ? formatAmount(v, c) : null);
