import { formatAmount } from "@/lib/utils/money";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Car, FileDown } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { BackButton } from "@/components/common/back-button";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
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
import { isParkingFloor, soldHeading } from "@/features/billing/lib/parking-lines";
import { unitStatusLabel, unitStatusToneFor } from "@/features/properties/lib/unit-codes";
import { getDeal, getDealOptions } from "@/features/deals/queries/deal.queries";
import { dealStatusLabel, dealTypeLabel } from "@/features/deals/lib/deal-label";
import { requirePagePermission } from "@/lib/permissions/authorization";
import { hasPermission } from "@/lib/permissions/policy";
import { RecalculateCommissionButton } from "@/features/deals/components/recalculate-commission-button";

export default async function DealPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ opportunityDraft?: string }>;
}) {
  const { id } = await params;
  const context = await requirePagePermission("deals.view");
  const canRecalculate = hasPermission(context, "settings.commissions");
  const [data, options] = await Promise.all([getDeal(id), getDealOptions()]);
  if (!data) notFound();
  const d = data.deal;
  const { opportunityDraft } = await searchParams;

  const activity = data.activities.filter((a) => a.activityType !== "deal.stage_changed");

  const place = [data.developmentName, data.propertyTitle].filter(Boolean).join(" · ");
  // Named by what is sold: a unit on a floor named Parking counts as parking.
  const sold = data.units.length + data.parking.length > 0;
  const hasUnits = data.units.some((unit) => !isParkingFloor(unit.floorLabel));
  const hasParking =
    data.parking.length > 0 || data.units.some((unit) => isParkingFloor(unit.floorLabel));
  const soldTitle = soldHeading(hasUnits, hasParking, true);

  return (
    <PageContainer>
      <PageHeader
        title={d.title}
        description={`${d.dealCode} · ${data.stageName} · ${dealStatusLabel(d.status)}`}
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
                <Button variant="secondary" disabled title="Make the bill first" className="gap-2">
                  <FileDown aria-hidden="true" className="size-4" />
                  Generate CTS
                </Button>
              ))}
            <BackButton fallbackHref="/pipeline" label="Back to pipeline" />
          </>
        }
      />
      <div className="mt-6 grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <Panel
            title={soldTitle}
            meta={sold ? place : undefined}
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
          >
            {sold ? (
              <div className="space-y-2.5">
                <ul className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
                  {data.units.map((unit) => (
                    <li
                      key={unit.id}
                      className={`rounded-lg border px-3 py-2 ${unitStatusToneFor(unit.status)}`}
                    >
                      <p className="flex items-baseline justify-between gap-3">
                        <span className="flex min-w-0 items-center gap-1.5 text-[13px] font-semibold">
                          {isParkingFloor(unit.floorLabel) ? (
                            <>
                              <Car aria-hidden="true" className="size-3.5 shrink-0" />
                              <span className="truncate">{unit.code}</span>
                            </>
                          ) : (
                            <span className="truncate">Unit {unit.code}</span>
                          )}
                        </span>
                        {unit.price && (
                          <span className="text-[13px] font-semibold tabular-nums">
                            {money(unit.price, d.currency)}
                          </span>
                        )}
                      </p>
                      <p className="text-[12px] opacity-80">
                        {[unit.floorLabel, unitStatusLabel(unit.status)]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </li>
                  ))}
                  {data.parking.map((slot) => (
                    <li key={slot.id} className="rounded-lg border border-border/60 px-3 py-2">
                      <p className="flex items-baseline justify-between gap-3">
                        <span className="flex min-w-0 items-center gap-1.5 text-[13px] font-semibold">
                          <Car
                            aria-hidden="true"
                            className="size-3.5 shrink-0 text-muted-foreground"
                          />
                          <span className="truncate">{slot.code}</span>
                        </span>
                        {slot.price && (
                          <span className="text-[13px] font-semibold tabular-nums">
                            {money(slot.price, d.currency)}
                          </span>
                        )}
                      </p>
                      <p className="text-[12px] text-muted-foreground">Parking</p>
                    </li>
                  ))}
                </ul>
                {data.parking.length > 0 &&
                  !data.parking.some((slot) => slot.price) &&
                  d.parkingAmount && (
                    <p className="text-[12px] text-muted-foreground tabular-nums">
                      Parking {money(d.parkingAmount, d.currency)}
                    </p>
                  )}
              </div>
            ) : (
              <Empty>
                {data.stageSlug === "leads"
                  ? "Units are picked when this lead moves to Opportunity."
                  : "No units selected."}
              </Empty>
            )}
          </Panel>

          <Panel title="Summary" flush>
            <dl className="grid divide-y divide-border/40 border-b border-border/40 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <Figure
                label="Value"
                value={money(d.amount, d.currency)}
                parts={
                  data.valueSplit && [
                    ["Units", money(data.valueSplit.units, d.currency)],
                    ["Parking", money(data.valueSplit.parking, d.currency)],
                  ]
                }
              />
              <Figure label="Expected commission" value={money(d.expectedCommission, d.currency)} />
              <Figure label="Probability" value={`${Number(d.probability)}%`} />
            </dl>
            <dl className="grid gap-x-6 gap-y-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
              <Info label="Expected close" value={date(d.expectedCloseDate)} />
              <Info label="Actual close" value={date(d.actualCloseDate)} />
              <Info label="Offer type" value={dealTypeLabel(d.dealType)} />
              <Info label="Assigned to" value={person(data.agentFirstName, data.agentLastName)} />
              <Info label="Team lead" value={person(data.brokerFirstName, data.brokerLastName)} />
              {data.lostReasonName && <Info label="Loss reason" value={data.lostReasonName} />}
            </dl>
            {d.lostNotes && (
              <p className="border-t border-border/40 px-4 py-3 text-[13px] text-muted-foreground">
                {d.lostNotes}
              </p>
            )}
          </Panel>

          <Panel
            flush={data.history.length > 0}
            title={data.history.length ? undefined : "Stage history"}
          >
            {data.history.length ? (
              <StageHistory
                currentStage={data.stageName}
                changes={data.history.map((v) => ({
                  ...v,
                  by: person(v.firstName, v.lastName) ?? "System",
                }))}
              />
            ) : (
              <Empty>No stage changes yet.</Empty>
            )}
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
        </div>

        <div className="min-w-0 space-y-4">
          <Panel
            title="Contacts"
            meta={data.contacts.length > 1 ? data.contacts.length : undefined}
            flush={data.contacts.length > 0}
          >
            {data.contacts.length ? (
              <ul className="divide-y divide-border/40">
                {data.contacts.map((v) => (
                  <li key={`${v.id}-${v.role}`}>
                    <Link
                      href={`/contacts/${v.id}`}
                      className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/30"
                    >
                      <span className="truncate text-[13px] font-medium">
                        {formatContactName(v)}
                      </span>
                      <span className="shrink-0 text-[12px] text-muted-foreground">
                        {label(v.role)}
                        {v.isPrimary ? " · Primary" : ""}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No contacts yet.</Empty>
            )}
          </Panel>

          <Panel title="Assigned to" flush={data.agents.length > 0}>
            {data.agents.length ? (
              <ul className="divide-y divide-border/40">
                {data.agents.map((v) => (
                  <li key={v.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <span className="truncate text-[13px] font-medium">
                      {person(v.firstName, v.lastName)}
                    </span>
                    <span className="shrink-0 text-[12px] text-muted-foreground">
                      {label(v.role)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No one assigned yet.</Empty>
            )}
          </Panel>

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
                    <li key={v.id} className="flex items-baseline justify-between gap-3 px-4 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium">
                          {person(v.firstName, v.lastName)}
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

          <Panel title="Tasks" flush={data.tasks.length > 0}>
            {data.tasks.length ? (
              <ul className="divide-y divide-border/40">
                {data.tasks.map((v) => (
                  <li key={v.id} className="px-4 py-3">
                    <p className="text-[13px] font-medium">{v.title}</p>
                    <p className="text-[12px] text-muted-foreground">
                      {label(v.status)} · {v.dueAt ? formatDateTime(v.dueAt) : "No due date"}
                    </p>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No tasks yet.</Empty>
            )}
          </Panel>
        </div>
      </div>
    </PageContainer>
  );
}

/** A panel's only content when it has nothing to list. */
function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-2 text-center text-[13px] text-muted-foreground">{children}</p>;
}

/** One key figure in the Summary strip. */
function Figure({
  label: caption,
  value,
  parts,
}: {
  label: string;
  value: string | null;
  /** How the value splits, one muted line each: label left, amount right. */
  parts?: [label: string, amount: string | null][] | null;
}) {
  return (
    <div className="px-4 py-3">
      <dt className="text-[12.5px] text-muted-foreground">{caption}</dt>
      <dd className="mt-0.5 text-[18px] leading-tight font-semibold tabular-nums">
        {value || <span className="font-normal text-muted-foreground/60">—</span>}
      </dd>
      {parts && (
        <dd className="mt-1.5 grid max-w-64 gap-0.5 text-[12.5px] text-muted-foreground tabular-nums">
          {parts.map(([part, amount]) => (
            <span key={part} className="flex justify-between gap-4">
              <span>{part}</span>
              <span>{amount}</span>
            </span>
          ))}
        </dd>
      )}
    </div>
  );
}

function Info({ label: caption, value }: { label: string; value: string | null }) {
  if (!value) return null;
  return (
    <div>
      <dt className="text-[12px] text-muted-foreground">{caption}</dt>
      <dd className="mt-0.5 text-[13px]">{value}</dd>
    </div>
  );
}

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "First Last", or `null` when no one is named, so callers can fall back. */
function person(first: string | null, last: string | null): string | null {
  const name = `${first ?? ""} ${last ?? ""}`.trim();
  return name || null;
}

/** The one date-time format used on this page. */
function formatDateTime(value: Date | string): string {
  const date = typeof value === "string" ? new Date(value) : value;
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Manila",
  }).format(date);
}

function date(value: string | null): string | null {
  return value
    ? new Intl.DateTimeFormat("en-PH", {
        dateStyle: "medium",
        timeZone: "UTC",
      }).format(new Date(value))
    : null;
}

const label = (v: string) => v.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());

/** An amount as the opportunity shows it, two decimals; null when none is set. */
const money = (v: string | null, c: string) => (v ? formatAmount(v, c) : null);
