import { Archive, Plus } from "lucide-react";
import { ListToolbar } from "@/components/common/list-toolbar";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { ButtonLink } from "@/components/ui/button";
import { DevelopmentGrid, label } from "@/features/developments";
import { loadDevelopmentsPageData } from "@/features/developments/lib/page-loaders";

export default async function DevelopmentsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { context, data, query, page, search, status, developmentStatuses } =
    await loadDevelopmentsPageData(searchParams);

  return (
    <PageContainer>
      <PageHeader
        title="Developments"
        description="Projects and their properties."
        actions={
          <>
            {context.permissions.has("developments.delete") && (
              <ButtonLink href="/developments/archive" variant="secondary" className="gap-2">
                <Archive aria-hidden="true" className="size-4" />
                Archive
              </ButtonLink>
            )}
            {context.permissions.has("developments.create") && (
              <ButtonLink href="/developments/new" variant="primary" className="gap-2">
                <Plus aria-hidden="true" className="size-4" />
                Add development
              </ButtonLink>
            )}
          </>
        }
      />

      <div className="mt-6 flex flex-col gap-3">
        <ListToolbar
          search={{
            value: search,
            label: "Search developments by code, name, or location",
            placeholder: "Search code, name, or location",
          }}
          selects={[
            {
              name: "status",
              label: "Status",
              value: status,
              allLabel: "All statuses",
              options: developmentStatuses.map((value) => ({ value, label: label(value) })),
            },
          ]}
          chips={
            (search || status) && (
              <ButtonLink href="/developments" variant="ghost" className="shrink-0">
                Clear filters
              </ButtonLink>
            )
          }
        />

        <DevelopmentGrid
          rows={data.rows}
          canUpdate={context.permissions.has("developments.update")}
          hasFilters={Boolean(search || status)}
        />

        {data.total > 0 && (
          <footer className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
            <span className="text-muted-foreground">
              Showing {data.rows.length} of {data.total.toLocaleString()}{" "}
              {data.total === 1 ? "development" : "developments"}
            </span>
            <div className="flex gap-2">
              {page > 1 && (
                <ButtonLink href={query(page - 1)} variant="secondary" size="sm">
                  Previous
                </ButtonLink>
              )}
              {page < data.pages && (
                <ButtonLink href={query(page + 1)} variant="secondary" size="sm">
                  Next
                </ButtonLink>
              )}
            </div>
          </footer>
        )}
      </div>
    </PageContainer>
  );
}
