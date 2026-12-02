import { Archive, Building2, Download, Plus } from "lucide-react";
import { FilterChips } from "@/components/common/filter-chips";
import { ListToolbar } from "@/components/common/list-toolbar";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { ButtonLink, buttonVariants } from "@/components/ui/button";
import { label, propertyStatuses, propertyTypes } from "@/features/properties";
import { PropertyList } from "@/features/properties/components/property-list";
import { propertyPageActions } from "@/features/properties/lib/property-page-actions";
import { writablePropertyIds } from "@/features/properties/queries/property-scope.queries";
import { listProperties } from "@/features/properties/queries/property.queries";
import { requirePagePermission } from "@/lib/permissions/authorization";
import { accessPageMode } from "@/features/properties/lib/access-page-mode";
import { cn } from "@/lib/utils/cn";

export default async function PropertiesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const context = await requirePagePermission("properties.view");
  const params = await searchParams;
  const page = Math.max(1, Number(params.page) || 1);
  const search = typeof params.search === "string" ? params.search : undefined;
  const status = typeof params.status === "string" ? params.status : undefined;
  const type = typeof params.type === "string" ? params.type : undefined;
  const data = await listProperties({ page, search, status, type });
  // The list shows granted properties; writes also need the data scope.
  const writable = await writablePropertyIds(
    context,
    data.rows.map((row) => row.id),
  );
  // Same rule as the Access page: granters edit it, "See everyone's property access" views it.
  const canOpenAccess = accessPageMode(context) !== null;

  const query = (next: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries({
      search,
      status,
      type,
      page: next,
    }))
      if (value !== undefined && value !== "") params.set(key, String(value));
    return `?${params}`;
  };

  return (
    <PageContainer>
      <PageHeader
        title="Properties"
        description="Properties, floors and units."
        actions={
          <div className="flex w-full flex-wrap items-center justify-between gap-4 rounded-xl border border-border bg-card px-3 py-3 sm:px-5 sm:py-4">
            <dl
              aria-label="Property summary"
              className="grid w-full min-w-0 grid-cols-3 lg:w-auto lg:flex-1 items-start divide-x divide-border/70 sm:max-w-xl"
            >
              <HeaderStat label="properties" value={data.summary.properties} />
              <HeaderStat label="units available" value={data.summary.unitsAvailable} />
              <HeaderStat label="without units yet" value={data.summary.needUnits} />
            </dl>
            <div className="flex max-w-full flex-wrap items-center gap-2 [&>a]:shrink-0 [&>a]:whitespace-nowrap">
              <a
                href={`/api/properties/export${query(1).replace(/[?&]page=1$/, "")}`}
                className={cn(buttonVariants({ variant: "secondary" }), "gap-2")}
              >
                <Download aria-hidden="true" className="size-4" />
                Export
              </a>
              {context.permissions.has("properties.delete") && (
                <ButtonLink href="/properties/archive" variant="secondary" className="gap-2">
                  <Archive aria-hidden="true" className="size-4" />
                  Archive
                </ButtonLink>
              )}
              {context.permissions.has("properties.create") && (
                <ButtonLink href="/properties/new" variant="primary" className="gap-2">
                  <Plus aria-hidden="true" className="size-4" />
                  Add property
                </ButtonLink>
              )}
            </div>
          </div>
        }
      />

      <ListToolbar
        className="mt-2"
        search={{
          value: search,
          label: "Search properties",
          placeholder: "Search by name, code or location",
        }}
        keep={{ type }}
        selects={[
          {
            name: "status",
            label: "Status",
            value: status,
            allLabel: "All statuses",
            options: propertyStatuses.map((v) => ({ value: v, label: label(v) })),
          },
        ]}
        chips={
          <FilterChips
            name="type"
            label="Property type"
            allLabel="All types"
            value={type}
            options={propertyTypes.flatMap((v) => {
              const found = data.typeCounts.find((row) => row.type === v);
              return found ? [{ value: v, label: label(v), count: found.value }] : [];
            })}
            query={{ search, status }}
          />
        }
      />

      {!data.rows.length ? (
        <div className="mt-3 grid place-items-center rounded-xl border border-border/60 bg-card px-6 py-16 text-center">
          <Building2 aria-hidden="true" className="size-8 text-muted-foreground/40" />
          <h2 className="mt-3 text-sm font-medium">No properties found.</h2>
        </div>
      ) : (
        <PropertyList
          canOpenAccess={canOpenAccess}
          rows={data.rows.map((row) => ({
            ...row,
            ...propertyPageActions(context, writable.has(row.id)),
          }))}
        />
      )}

      <footer className="mt-3 flex flex-wrap items-center justify-between gap-3 px-1 text-xs">
        <span className="text-muted-foreground">
          Showing {data.rows.length} of {data.total} {data.total === 1 ? "property" : "properties"}
        </span>
        {data.pages > 1 && (
          <span className="flex items-center gap-3">
            <span className="text-muted-foreground tabular-nums">
              Page {data.page} of {data.pages}
            </span>
            <span className="flex gap-2">
              {page > 1 && (
                <ButtonLink variant="secondary" size="sm" href={query(page - 1)}>
                  Previous
                </ButtonLink>
              )}
              {page < data.pages && (
                <ButtonLink variant="secondary" size="sm" href={query(page + 1)}>
                  Next
                </ButtonLink>
              )}
            </span>
          </span>
        )}
      </footer>
    </PageContainer>
  );
}

/** One figure in the header: the number, and what it counts. */
function HeaderStat({ value, label }: { value: number; label: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 px-2 text-left first:pl-0 sm:px-5">
      <dt className="order-2 text-[11px] leading-4 text-muted-foreground sm:text-xs sm:leading-5">
        {label}
      </dt>
      <dd className="order-1 text-2xl leading-7 font-semibold tracking-tight text-foreground tabular-nums">
        {value}
      </dd>
    </div>
  );
}
