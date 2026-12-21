import {
  Archive,
  Mail,
  Megaphone,
  MessageSquare,
  Plus,
  Share2,
  type LucideIcon,
} from "lucide-react";
import { BackButton } from "@/components/common/back-button";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ListCard, type ListCardTone } from "@/components/common/list-card";
import { formatDateTime } from "@/features/contacts/lib/helpers";
import { CampaignRowActions } from "@/features/marketing/components/campaign-actions";
import { CampaignFilters } from "@/features/marketing/components/campaign-filters";
import { ListPagination } from "@/features/marketing/components/list-pagination";
import {
  CampaignStatusBadge,
  ChannelBadge,
} from "@/features/marketing/components/marketing-badges";
import { MarketingNav } from "@/features/marketing/components/marketing-nav";
import {
  DEFAULT_MARKETING_PAGE_SIZE,
  MARKETING_PAGE_SIZES,
} from "@/features/marketing/lib/marketing-meta";
import { listCampaigns } from "@/features/marketing/queries/marketing.queries";
import { requirePagePermission } from "@/lib/permissions/authorization";

/** Each channel's tile, in the brand colours. */
const channelTile: Record<string, { icon: LucideIcon; tone: ListCardTone }> = {
  email: { icon: Mail, tone: "purple" },
  sms: { icon: MessageSquare, tone: "blue" },
  social: { icon: Share2, tone: "navy" },
};
const otherTile = { icon: Megaphone, tone: "gray" as const };

export default async function CampaignsPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    search?: string;
    status?: string;
    channel?: string;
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
  const canSend = context.permissions.has("marketing.send");
  const canDelete = context.permissions.has("marketing.delete");
  const data = await listCampaigns({
    page,
    pageSize,
    search: query.search,
    archived: query.archived,
    status: query.status,
    channel: query.channel,
  });
  const hasFilters = Boolean(query.search || query.status || query.channel);

  const preserved = new URLSearchParams();
  if (query.search) preserved.set("search", query.search);
  if (query.archived === "1") preserved.set("archived", "1");
  if (query.status) preserved.set("status", query.status);
  if (query.channel) preserved.set("channel", query.channel);
  if (pageSize !== DEFAULT_MARKETING_PAGE_SIZE) preserved.set("pageSize", String(pageSize));
  const preservedQuery = preserved.toString();

  return (
    <PageContainer>
      <PageHeader
        title="Campaigns"
        description="Send messages to your contacts."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canDelete ? (
              <ButtonLink
                href={
                  query.archived === "1"
                    ? "/marketing/campaigns"
                    : "/marketing/campaigns?archived=1"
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
              <ButtonLink href="/marketing/campaigns/new" variant="primary" className="gap-2">
                <Plus aria-hidden="true" className="size-4" />
                Add campaign
              </ButtonLink>
            ) : null}
          </div>
        }
      />

      <MarketingNav current="/marketing/campaigns" />

      <div className="flex flex-col gap-3">
        <div>
          <CampaignFilters
            search={query.search}
            status={query.status}
            channel={query.channel}
            preservedQuery={preservedQuery}
          />
        </div>
        <div>
          {data.rows.length ? (
            <>
              <ul className="space-y-3">
                {data.rows.map((campaign) => {
                  const tile = channelTile[campaign.channel] ?? otherTile;
                  return (
                    <ListCard
                      key={campaign.id}
                      href={`/marketing/campaigns/${campaign.id}`}
                      label={`Open ${campaign.name}`}
                      icon={tile.icon}
                      tone={tile.tone}
                      title={campaign.name}
                      badge={
                        <>
                          <CampaignStatusBadge status={campaign.status} />
                          <ChannelBadge channel={campaign.channel} />
                        </>
                      }
                      meta={[
                        campaign.emailTemplateName ??
                          campaign.smsTemplateName ??
                          "No message template",
                        campaign.scheduledAt
                          ? `Scheduled ${formatDateTime(campaign.scheduledAt)}`
                          : "Not scheduled",
                        `Created ${formatDateTime(campaign.createdAt)}`,
                      ]}
                      figure={{
                        value: (
                          <>
                            <span className="text-[15px] font-semibold text-foreground">
                              {campaign.sentCount.toLocaleString()}
                            </span>{" "}
                            of {campaign.recipientCount.toLocaleString()} sent
                          </>
                        ),
                        progress: campaign.recipientCount
                          ? campaign.sentCount / campaign.recipientCount
                          : 0,
                        note:
                          campaign.failedCount > 0 ? (
                            <span className="text-destructive">
                              {campaign.failedCount.toLocaleString()} failed
                            </span>
                          ) : undefined,
                      }}
                      actions={
                        <CampaignRowActions
                          id={campaign.id}
                          name={campaign.name}
                          status={campaign.status}
                          channel={campaign.channel}
                          canManage={canManage}
                          canSendMessages={canSend}
                          canDeleteCampaign={canDelete}
                          archived={query.archived === "1"}
                        />
                      }
                    />
                  );
                })}
              </ul>
              <ListPagination
                total={data.total}
                page={data.page}
                pages={data.pages}
                pageSize={data.pageSize}
                basePath="/marketing/campaigns"
                preservedQuery={preservedQuery}
              />
            </>
          ) : (
            <div className="rounded-xl border border-border/60 bg-card">
              <EmptyState
                icon={Megaphone}
                title={hasFilters ? "No campaigns match" : "No campaigns yet"}
                description={
                  hasFilters
                    ? undefined
                    : "Pick a template and the contacts to send it to. Make a template first if you have none."
                }
                action={
                  hasFilters ? (
                    <ButtonLink href="/marketing/campaigns" variant="secondary">
                      Clear filters
                    </ButtonLink>
                  ) : canManage ? (
                    <ButtonLink href="/marketing/campaigns/new" variant="primary" className="gap-2">
                      <Plus aria-hidden="true" className="size-4" />
                      Add campaign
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
