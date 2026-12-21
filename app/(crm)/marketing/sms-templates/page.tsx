import { Archive, MessageSquare, Plus } from "lucide-react";
import { BackButton } from "@/components/common/back-button";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { ButtonLink } from "@/components/ui/button";
import { DotBadge } from "@/components/ui/dot-badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ListCard } from "@/components/common/list-card";
import { formatDateTime } from "@/features/contacts/lib/helpers";
import { ListPagination } from "@/features/marketing/components/list-pagination";
import { MarketingNav } from "@/features/marketing/components/marketing-nav";
import { TemplateFilters } from "@/features/marketing/components/template-filters";
import { TemplateToggle } from "@/features/marketing/components/template-toggle";
import {
  DEFAULT_MARKETING_PAGE_SIZE,
  MARKETING_PAGE_SIZES,
} from "@/features/marketing/lib/marketing-meta";
import {
  getTemplateCategories,
  listSmsTemplates,
} from "@/features/marketing/queries/marketing.queries";
import { requirePagePermission } from "@/lib/permissions/authorization";

export default async function SmsTemplatesPage({
  searchParams,
}: {
  searchParams: Promise<{
    page?: string;
    pageSize?: string;
    search?: string;
    category?: string;
    active?: string;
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
  const [data, categories] = await Promise.all([
    listSmsTemplates({
      page,
      pageSize,
      search: query.search,
      archived: query.archived,
      category: query.category,
      active: query.active,
    }),
    getTemplateCategories(),
  ]);
  const hasFilters = Boolean(query.search || query.category || query.active);

  const preserved = new URLSearchParams();
  if (query.search) preserved.set("search", query.search);
  if (query.archived === "1") preserved.set("archived", "1");
  if (query.category) preserved.set("category", query.category);
  if (query.active) preserved.set("active", query.active);
  if (pageSize !== DEFAULT_MARKETING_PAGE_SIZE) preserved.set("pageSize", String(pageSize));
  const preservedQuery = preserved.toString();

  return (
    <PageContainer>
      <PageHeader
        title="SMS templates"
        description="Reusable text messages."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canDelete ? (
              <ButtonLink
                href={
                  query.archived === "1"
                    ? "/marketing/sms-templates"
                    : "/marketing/sms-templates?archived=1"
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
              <ButtonLink href="/marketing/sms-templates/new" variant="primary" className="gap-2">
                <Plus aria-hidden="true" className="size-4" />
                Add SMS template
              </ButtonLink>
            ) : null}
          </div>
        }
      />

      <MarketingNav current="/marketing/sms-templates" />

      <div className="flex flex-col gap-3">
        <div>
          <TemplateFilters
            type="sms"
            search={query.search}
            category={query.category}
            active={query.active}
            categories={categories.sms}
            preservedQuery={preservedQuery}
          />
        </div>
        <div>
          {data.rows.length ? (
            <>
              <ul className="space-y-3">
                {data.rows.map((template) => (
                  <ListCard
                    key={template.id}
                    href={`/marketing/sms-templates/${template.id}`}
                    label={`Open ${template.name}`}
                    icon={MessageSquare}
                    tone={template.isActive ? "blue" : "gray"}
                    title={template.name}
                    badge={
                      <DotBadge tone={template.isActive ? "green" : "gray"}>
                        {template.isActive ? "Active" : "Inactive"}
                      </DotBadge>
                    }
                    meta={[
                      <span key="body" className="line-clamp-1" title={template.body}>
                        {template.body}
                      </span>,
                      `${template.body.length.toLocaleString()} characters`,
                      template.category || "Uncategorized",
                      `Updated ${formatDateTime(template.updatedAt)}`,
                    ]}
                    actions={
                      <>
                        <ButtonLink
                          href={`/marketing/sms-templates/${template.id}`}
                          variant="secondary"
                          size="sm"
                          className="bg-primary/10 text-primary hover:bg-primary/15"
                        >
                          View
                        </ButtonLink>
                        {canManage ? (
                          <TemplateToggle
                            type="sms"
                            id={template.id}
                            name={template.name}
                            active={template.isActive}
                          />
                        ) : null}
                      </>
                    }
                  />
                ))}
              </ul>
              <ListPagination
                total={data.total}
                page={data.page}
                pages={data.pages}
                pageSize={data.pageSize}
                basePath="/marketing/sms-templates"
                preservedQuery={preservedQuery}
              />
            </>
          ) : (
            <div className="rounded-xl border border-border/60 bg-card">
              <EmptyState
                icon={MessageSquare}
                title={hasFilters ? "No templates match" : "No SMS templates yet"}
                description={
                  hasFilters
                    ? undefined
                    : "Write a text message once, then reuse it in campaigns and follow-ups."
                }
                action={
                  hasFilters ? (
                    <ButtonLink href="/marketing/sms-templates" variant="secondary">
                      Clear filters
                    </ButtonLink>
                  ) : canManage ? (
                    <ButtonLink
                      href="/marketing/sms-templates/new"
                      variant="primary"
                      className="gap-2"
                    >
                      <Plus aria-hidden="true" className="size-4" />
                      Add SMS template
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
