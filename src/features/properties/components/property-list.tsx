import { ChevronRight, Users } from "lucide-react";
import Link from "next/link";

import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import { label } from "../lib/helpers";
import { PROPERTY_LIST_GRID, propertyStatusTone } from "../lib/property-list";

export type PropertyListRow = {
  id: string;
  code: string;
  title: string;
  type: string;
  status: string;
  city: string | null;
  province: string | null;
  developmentName: string | null;
  granted: { visible: number; available: number; floors: number };
  canEdit: boolean;
  canManageUnits: boolean;
};

/** One row per property: what and where it is, its status, units free and floors. */
export function PropertyList({
  rows,
  canOpenAccess,
}: {
  rows: PropertyListRow[];
  canOpenAccess: boolean;
}) {
  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-border/60 bg-card">
      <div
        aria-hidden="true"
        className={cn(
          "hidden border-b border-border/60 px-5 py-3 text-[13px] text-muted-foreground",
          PROPERTY_LIST_GRID,
        )}
      >
        <span>Property</span>
        <span>Type · development</span>
        <span>Status</span>
        <span>Units</span>
        <span />
      </div>
      <ul className="divide-y divide-border/60">
        {rows.map((row) => {
          const location = [row.city, row.province].filter(Boolean).join(", ");
          const units = row.granted;
          return (
            <li
              key={row.id}
              className={cn(
                "group relative flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 transition-colors hover:bg-muted/30 lg:px-5",
                PROPERTY_LIST_GRID,
              )}
            >
              <Link
                href={`/properties/${row.id}`}
                aria-label={`Open ${row.title}`}
                className="absolute inset-0 z-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
              />
              <div className="min-w-0 basis-full lg:basis-auto">
                <p className="flex min-w-0 items-baseline gap-x-2" title={row.title}>
                  <span className="shrink-0 font-mono text-[12px] text-muted-foreground">
                    {row.code}
                  </span>
                  <span className="min-w-0 truncate text-[15px] font-semibold text-foreground group-hover:text-primary">
                    {row.title}
                  </span>
                </p>
                {location ? (
                  <p className="truncate text-[13px] text-muted-foreground">{location}</p>
                ) : row.canEdit ? (
                  <Link
                    href={`/properties/${row.id}/edit`}
                    className="relative z-10 rounded-sm text-[13px] font-medium text-amber-600 hover:underline dark:text-amber-400"
                  >
                    Add location
                  </Link>
                ) : (
                  <p className="text-[13px] text-muted-foreground">No location set</p>
                )}
              </div>
              <div className="min-w-0 text-[13px] lg:text-sm">
                <p className="truncate text-foreground">{label(row.type)}</p>
                {row.developmentName && (
                  <p className="truncate text-[13px] text-muted-foreground">
                    {row.developmentName}
                  </p>
                )}
              </div>
              <p
                className={cn("text-[13px] font-medium lg:text-sm", propertyStatusTone(row.status))}
              >
                {label(row.status)}
              </p>
              <div className="min-w-0 basis-full text-[13px] lg:basis-auto">
                {units.visible ? (
                  <>
                    <p className="flex items-baseline justify-between gap-3 text-muted-foreground tabular-nums">
                      <span>
                        <span className="text-[15px] font-semibold text-foreground">
                          {units.available}
                        </span>{" "}
                        of {units.visible} {units.visible === 1 ? "unit" : "units"} free
                      </span>
                      {units.floors > 0 && (
                        <span className="shrink-0">
                          {units.floors} {units.floors === 1 ? "floor" : "floors"}
                        </span>
                      )}
                    </p>
                    <div
                      role="progressbar"
                      aria-label="Units free"
                      aria-valuemin={0}
                      aria-valuemax={units.visible}
                      aria-valuenow={units.available}
                      className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-muted-foreground/15"
                    >
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${(units.available / units.visible) * 100}%` }}
                      />
                    </div>
                  </>
                ) : (
                  <p className="text-muted-foreground">
                    No units yet
                    {row.canManageUnits && (
                      <Link
                        href={`/properties/${row.id}`}
                        className="relative z-10 ml-2 font-medium text-primary hover:underline"
                      >
                        Add
                      </Link>
                    )}
                  </p>
                )}
              </div>
              <div className="relative z-10 ml-auto flex items-center justify-end gap-2">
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
                {(units.visible > 0 || row.canManageUnits) && (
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
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
