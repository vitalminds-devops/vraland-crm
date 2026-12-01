import {
  Archive,
  Building2,
  ChevronRight,
  Download,
  MapPin,
  Plus,
  Search,
  Users,
} from "lucide-react";
import Link from "next/link";
import { FilterChips } from "@/components/common/filter-chips";
import { FilterForm } from "@/components/common/filter-form";
import { ListCard, type ListCardTone } from "@/components/common/list-card";
import { PageContainer } from "@/components/common/page-container";
import { PageHeader } from "@/components/common/page-header";
import { ButtonLink, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { DotBadge, type DotBadgeTone } from "@/components/ui/dot-badge";
import { label, propertyStatuses, propertyTypes, fieldClass } from "@/features/properties";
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

      <div className="mt-2 flex flex-wrap items-center gap-3">
        <FilterForm className="flex min-w-0 flex-1 basis-72 items-center gap-2">
          {type && <input type="hidden" name="type" value={type} />}
          <label className="relative min-w-0 flex-1">
            <Search
              aria-hidden="true"
              className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              name="search"
              aria-label="Search properties"
              defaultValue={search}
              placeholder="Search by name, code or location"
              className={cn(fieldClass, "bg-card pl-9 shadow-none")}
            />
          </label>
          <NativeSelect
            name="status"
            aria-label="Status"
            defaultValue={status ?? ""}
            className={cn(fieldClass, "bg-card pr-9 shadow-none")}
            wrapperClassName="w-36 shrink-0"
          >
            <NativeSelectOption value="">All statuses</NativeSelectOption>
            {propertyStatuses.map((v) => (
              <NativeSelectOption key={v} value={v}>
                {label(v)}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </FilterForm>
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
      </div>

      {!data.rows.length ? (
        <div className="mt-3 grid place-items-center rounded-xl border border-border/60 bg-card px-6 py-16 text-center">
          <Building2 aria-hidden="true" className="size-8 text-muted-foreground/40" />
          <h2 className="mt-3 text-sm font-medium">No properties found.</h2>
        </div>
      ) : (
        <ul className="mt-3 space-y-3">
          {data.rows.map((row) => {
            const location = [row.city, row.province].filter(Boolean).join(", ");
            const rowActions = propertyPageActions(context, writable.has(row.id));
            const units = row.granted;
            return (
              <ListCard
                key={row.id}
                href={`/properties/${row.id}`}
                label={`Open ${row.title}`}
                icon={Building2}
                tone={typeTone(row.type)}
                title={row.title}
                badge={
                  <DotBadge
                    tone={statusBadgeTone(row.status)}
                    className="px-2 py-0.5 text-[11px] leading-4"
                  >
                    {label(row.status)}
                  </DotBadge>
                }
                meta={[
                  location ? (
                    <>
                      <MapPin aria-hidden="true" className="size-3 shrink-0" />
                      {location}
                    </>
                  ) : rowActions.canEdit ? (
                    <Link
                      href={`/properties/${row.id}/edit`}
                      className="font-medium text-amber-600 hover:underline dark:text-amber-400"
                    >
                      Add location
                    </Link>
                  ) : (
                    "No location set"
                  ),
                  [label(row.type), row.developmentName].filter(Boolean).join(" · "),
                  <span key="code" className="rounded bg-muted px-1.5 font-mono text-[11px]">
                    {row.code}
                  </span>,
                ]}
                figure={
                  units.visible
                    ? {
                        value: (
                          <>
                            <span className="text-[15px] font-semibold text-foreground">
                              {units.available}
                            </span>{" "}
                            of {units.visible} {units.visible === 1 ? "unit" : "units"} free
                          </>
                        ),
                        aside: units.floors > 0 ? floorLabel(units.floors) : undefined,
                        progress: units.available / units.visible,
                      }
                    : { value: "No units yet" }
                }
                actions={
                  <>
                    {canOpenAccess && (
                      <ButtonLink
                        href={`/properties/${row.id}/access`}
                        variant="secondary"
                        size="sm"
                        className="gap-1.5"
                        aria-label={`Who can see ${row.title}`}
                      >
                        <Users aria-hidden="true" className="size-3.5" />
                        Access
                      </ButtonLink>
                    )}
                    {(units.visible || rowActions.canManageUnits) && (
                      <ButtonLink
                        href={`/properties/${row.id}`}
                        variant="secondary"
                        size="sm"
                        className="gap-1 bg-primary/10 text-primary hover:bg-primary/15"
                      >
                        Open
                        <ChevronRight aria-hidden="true" className="size-3.5" />
                      </ButtonLink>
                    )}
                  </>
                }
              />
            );
          })}
        </ul>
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

function statusBadgeTone(status: string): DotBadgeTone {
  if (status === "active") return "green";
  if (status === "reserved" || status === "pending" || status === "under_contract") return "amber";
  if (status === "sold" || status === "rented") return "blue";
  return "gray";
}

/** The icon tile's colour for each kind of property. */
function typeTone(type: string): ListCardTone {
  if (type === "condominium") return "purple";
  if (type === "commercial") return "amber";
  if (type === "house_and_lot" || type === "townhouse") return "green";
  if (type === "lot") return "blue";
  return "gray";
}

/** "3 floors" / "1 floor". */
function floorLabel(count: number): string {
  return `${count} ${count === 1 ? "floor" : "floors"}`;
}
