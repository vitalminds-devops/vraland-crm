import { Archive, Search } from "lucide-react";
import { BackButton } from "@/components/common/back-button";
import { FilterForm } from "@/components/common/filter-form";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Input } from "@/components/ui/input";
import { ListCard } from "@/components/common/list-card";
import { ButtonLink } from "@/components/ui/button";
import { propertyTypeTile } from "@/features/properties/lib/type-tile";
import { label, RestorePropertyButton } from "@/features/properties";
import { listArchivedProperties } from "@/features/properties/queries/property.queries";
import { formatDate } from "@/features/contacts/lib/helpers";
import { requirePagePermission } from "@/lib/permissions/authorization";

export const metadata = { title: "Archived properties" };

export default async function ArchivedPropertiesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; search?: string }>;
}) {
  await requirePagePermission("properties.delete");
  const q = await searchParams;
  const page = Math.max(1, Math.floor(Number(q.page) || 1));
  const data = await listArchivedProperties({ page, search: q.search });

  const pageHref = (target: number) =>
    `/properties/archive?${new URLSearchParams({
      ...(q.search ? { search: q.search } : {}),
      page: String(target),
    }).toString()}`;

  return (
    <PageContainer>
      <PageHeader
        title="Archived properties"
        description="Restore to bring one back"
        actions={<BackButton fallbackHref="/properties" label="Back to properties" />}
      />
      <div className="mt-6 flex flex-col gap-6">
        <FilterForm>
          <label className="relative block min-w-0">
            <Search
              aria-hidden="true"
              className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              name="search"
              defaultValue={q.search}
              placeholder="Search archived properties"
              aria-label="Search archived properties"
              className="h-10 w-full rounded-md border bg-card pr-3 pl-9 text-sm"
            />
          </label>
        </FilterForm>

        {data.rows.length === 0 ? (
          <div className="rounded-xl border border-border/60 bg-card py-16">
            <EmptyState icon={Archive} title={q.search ? "No matches" : "No archived properties"} />
          </div>
        ) : (
          <>
            <ul className="space-y-3">
              {data.rows.map((row) => {
                const tile = propertyTypeTile(row.type);
                const location = [row.city, row.province].filter(Boolean).join(", ");
                return (
                  <ListCard
                    key={row.id}
                    icon={tile.icon}
                    tone="gray"
                    title={row.title}
                    meta={[
                      row.code,
                      label(row.type),
                      location || "No location",
                      `Archived ${row.archivedAt ? formatDate(row.archivedAt) : "on an unknown date"}`,
                    ]}
                    actions={<RestorePropertyButton propertyId={row.id} />}
                  />
                );
              })}
            </ul>
            <footer className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
              <span className="text-muted-foreground">
                Showing {data.rows.length} of {data.total.toLocaleString()} archived{" "}
                {data.total === 1 ? "property" : "properties"}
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
        )}
      </div>
    </PageContainer>
  );
}
