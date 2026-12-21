import { Archive, Plus, Workflow } from "lucide-react";
import { BackButton } from "@/components/common/back-button";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ListCard } from "@/components/common/list-card";
import { formatDateTime } from "@/features/contacts/lib/helpers";
import { ListPagination } from "@/features/marketing/components/list-pagination";
import {
  SequenceStatusBadge,
  TriggerBadge,
} from "@/features/marketing/components/marketing-badges";
import { MarketingNav } from "@/features/marketing/components/marketing-nav";
import {
  DEFAULT_MARKETING_PAGE_SIZE,
  MARKETING_PAGE_SIZES,
} from "@/features/marketing/lib/marketing-meta";
import { SequenceFilters } from "@/features/marketing/components/sequence-filters";
import { listSequences } from "@/features/marketing/queries/marketing.queries";
import { requirePagePermission } from "@/lib/permissions/authorization";

export default async function AutomationsPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    search?: string;
    active?: string;
    trigger?: string;
    archived?: string;
  }>;
}) {
  const query = await searchParams;
  const page = Math.max(1, Math.floor(Number(query.page) || 1));
  const pageSize = (MARKETING_PAGE_SIZES as readonly number[]).includes(Number(query.pageSize))
    ? Number(query.pageSize)
    : DEFAULT_MARKETING_PAGE_SIZE;
  const context = await requirePagePermission("marketing.view");
  const canManage = context.permissions.has("marketing.manage");
  const canDelete = context.permissions.has("marketing.delete");
  const data = await listSequences({
    page,
    pageSize,
    search: query.search,
    archived: query.archived,
    active: query.active,
    trigger: query.trigger,
  });
  const hasFilters = Boolean(query.search || query.active || query.trigger);

  const preserved = new URLSearchParams();
  if (query.search) preserved.set("search", query.search);
  if (query.archived === "1") preserved.set("archived", "1");
  if (query.active) preserved.set("active", query.active);
  if (query.trigger) preserved.set("trigger", query.trigger);
  if (pageSize !== DEFAULT_MARKETING_PAGE_SIZE) preserved.set("pageSize", String(pageSize));
  const preservedQuery = preserved.toString();

  return (
    <PageContainer>
      <PageHeader
        title="Follow-ups"
        description="Messages sent to a person over days, step by step."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canDelete ? (
              <ButtonLink
                href={
                  query.archived === "1"
                    ? "/marketing/automations"
                    : "/marketing/automations?archived=1"
                }
                variant="secondary"
                className="gap-2"
              >
                <Archive aria-hidden="true" className="size-4" />
                {query.archived === "1" ? "Hide archived" : "Show archived"}
              </ButtonLink>
            ) : null}
            <BackButton fallbackHref="/marketing" label="Back to marketing" />
            {canManage ? (
              <ButtonLink href="/marketing/automations/new" variant="primary" className="gap-2">
                <Plus aria-hidden="true" className="size-4" />
                Add follow-up
              </ButtonLink>
            ) : null}
          </div>
        }
      />

      <MarketingNav current="/marketing/automations" />

      <div className="flex flex-col gap-3">
        <div>
          <SequenceFilters
            search={query.search}
            active={query.active}
            trigger={query.trigger}
            preservedQuery={preservedQuery}
          />
        </div>
        <div>
          {data.rows.length ? (
            <>
              <ul className="space-y-3">
                {data.rows.map((sequence) => (
                  <ListCard
                    key={sequence.id}
                    href={`/marketing/automations/${sequence.id}`}
                    label={`Open ${sequence.name}`}
                    icon={Workflow}
                    tone={sequence.isActive ? "purple" : "gray"}
                    title={sequence.name}
                    badge={
                      <>
                        <SequenceStatusBadge isActive={sequence.isActive} />
                        <TriggerBadge trigger={sequence.triggerType} />
                      </>
                    }
                    meta={[
                      sequence.description && (
                        <span
                          key="description"
                          className="line-clamp-1"
                          title={sequence.description}
                        >
                          {sequence.description}
                        </span>
                      ),
                      `${sequence.stepCount.toLocaleString()} ${sequence.stepCount === 1 ? "step" : "steps"}`,
                      `${sequence.enrollmentCount.toLocaleString()} ${sequence.enrollmentCount === 1 ? "person" : "people"}`,
                      `Created ${formatDateTime(sequence.createdAt)}`,
                    ]}
                    actions={
                      <ButtonLink
                        href={`/marketing/automations/${sequence.id}`}
                        variant="secondary"
                        size="sm"
                        className="bg-primary/10 text-primary hover:bg-primary/15"
                      >
                        View
                      </ButtonLink>
                    }
                  />
                ))}
              </ul>
              <ListPagination
                total={data.total}
                page={data.page}
                pages={data.pages}
                pageSize={data.pageSize}
                basePath="/marketing/automations"
                preservedQuery={preservedQuery}
              />
            </>
          ) : (
            <div className="rounded-xl border border-border/60 bg-card">
              <EmptyState
                icon={Workflow}
                title={hasFilters ? "No follow-ups match" : "No follow-ups yet"}
                action={
                  hasFilters ? (
                    <ButtonLink href="/marketing/automations" variant="secondary">
                      Clear filters
                    </ButtonLink>
                  ) : canManage ? (
                    <ButtonLink
                      href="/marketing/automations/new"
                      variant="primary"
                      className="gap-2"
                    >
                      <Plus aria-hidden="true" className="size-4" />
                      Add follow-up
                    </ButtonLink>
                  ) : undefined
                }
              />
            </div>
          )}
        </div>
      </div>
    </PageContainer>
  );
}
