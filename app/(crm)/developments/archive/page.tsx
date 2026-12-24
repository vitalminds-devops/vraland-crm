import { Archive, Building2 } from "lucide-react";
import { BackButton } from "@/components/common/back-button";
import { ListCard } from "@/components/common/list-card";
import { ListToolbar } from "@/components/common/list-toolbar";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { DevelopmentRestoreButton } from "@/features/developments/components/development-archive-buttons";
import { listDevelopments } from "@/features/developments/queries/development.queries";
import { requirePagePermission } from "@/lib/permissions/authorization";

export const metadata = { title: "Archived developments" };

export default async function ArchivedDevelopmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string }>;
}) {
  await requirePagePermission("developments.delete");
  const q = await searchParams;
  const page = Math.max(1, Math.floor(Number(q.page) || 1));
  const search = q.search?.trim() || undefined;
  const data = await listDevelopments({ page, archived: true, search });
  // Paging keeps the search.
  const pageHref = (to: number) =>
    `?${new URLSearchParams({ page: String(to), ...(search ? { search } : {}) })}`;

  return (
    <PageContainer>
      <PageHeader
        title="Archived developments"
        actions={<BackButton fallbackHref="/developments" label="Back to developments" />}
      />
      <div className="mt-6 flex flex-col gap-6">
        <ListToolbar
          search={{
            value: search,
            label: "Search archived developments",
            placeholder: "Search archived developments",
          }}
        />
        {data.rows.length === 0 ? (
          <div className="rounded-xl border border-border/60 bg-card py-16">
            <EmptyState icon={Archive} title="No archived developments" />
          </div>
        ) : (
          <ul className="space-y-3">
            {data.rows.map((row) => (
              <ListCard
                key={row.id}
                icon={Building2}
                tone="gray"
                title={row.name}
                meta={[
                  row.code,
                  [row.city, row.province].filter(Boolean).join(", ") || "No location",
                ]}
                actions={<DevelopmentRestoreButton id={row.id} />}
              />
            ))}
          </ul>
        )}
        {data.pages > 1 && (
          <footer className="flex justify-end gap-2 text-xs">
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
          </footer>
        )}
      </div>
    </PageContainer>
  );
}
