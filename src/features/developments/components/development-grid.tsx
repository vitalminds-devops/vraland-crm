import { ChevronRight, Layers, Pencil } from "lucide-react";
import Link from "next/link";

import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/utils/cn";
import { label } from "../lib/development-utils";
import { DEVELOPMENT_LIST_GRID, PHASE_STEPS, developmentPhase } from "../lib/development-list";

type DevelopmentRow = {
  id: string;
  name: string;
  code: string;
  status: string;
  city: string | null;
  province: string | null;
  propertyNames: string[];
  unitCount: number;
};

type Props = {
  rows: DevelopmentRow[];
  canUpdate: boolean;
  hasFilters?: boolean;
};

const phaseTone = { open: "bg-amber-500", done: "bg-emerald-500", off: "" } as const;

/** The development's phase as a four-step bar and its name. */
function PhaseCell({ status }: { status: string }) {
  const phase = developmentPhase(status);
  return (
    <div className="min-w-0 basis-full lg:basis-auto">
      <div
        role="progressbar"
        aria-label="Phase"
        aria-valuemin={0}
        aria-valuemax={PHASE_STEPS}
        aria-valuenow={phase.step}
        className="flex w-40 max-w-full gap-1"
      >
        {Array.from({ length: PHASE_STEPS }, (_, index) => (
          <span
            key={index}
            className={cn(
              "h-1.5 flex-1 rounded-full",
              index < phase.step ? phaseTone[phase.tone] : "bg-muted-foreground/15",
            )}
          />
        ))}
      </div>
      <p className="mt-1 truncate text-[13px] text-muted-foreground">
        <span className={cn("font-medium", phase.step ? "text-foreground" : "")}>
          {label(status)}
        </span>
        {phase.step > 0 && ` · ${phase.step} of ${PHASE_STEPS}`}
      </p>
    </div>
  );
}

/** One row per development: what and where it is, its phase, its properties and units. */
export function DevelopmentGrid({ rows, canUpdate, hasFilters = false }: Props) {
  if (!rows.length) {
    return (
      <div className="grid place-items-center rounded-xl border border-border/60 bg-card px-6 py-16 text-center">
        <Layers aria-hidden="true" className="size-8 text-muted-foreground/40" />
        <h2 className="mt-3 text-sm font-medium">
          {hasFilters ? "No matching developments" : "No developments yet"}
        </h2>
        <p className="mt-1 max-w-sm text-sm text-muted-foreground">
          {hasFilters
            ? "Try another search or clear the filters to see all developments."
            : "Developments and their properties will appear here once added."}
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-border/60 bg-card">
      <div
        aria-hidden="true"
        className={cn(
          "hidden border-b border-border/60 px-5 py-3 text-[13px] text-muted-foreground",
          DEVELOPMENT_LIST_GRID,
        )}
      >
        <span>Development</span>
        <span>Phase</span>
        <span>Properties</span>
        <span className="text-right">Units</span>
        <span />
      </div>
      <ul className="divide-y divide-border/60">
        {rows.map((row) => {
          const location = [row.city, row.province].filter(Boolean).join(", ");
          const propertyCount = row.propertyNames.length;
          const shown = row.propertyNames.slice(0, 3);
          return (
            <li
              key={row.id}
              className={cn(
                "group relative flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 transition-colors hover:bg-muted/30 lg:px-5",
                DEVELOPMENT_LIST_GRID,
              )}
            >
              <Link
                href={`/developments/${row.id}`}
                aria-label={`View properties in ${row.name}`}
                className="absolute inset-0 z-0 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
              />
              <div className="min-w-0 basis-full lg:basis-auto">
                <p className="flex min-w-0 items-baseline gap-x-2" title={row.name}>
                  <span className="shrink-0 font-mono text-[12px] text-muted-foreground">
                    {row.code}
                  </span>
                  <span className="min-w-0 truncate text-[15px] font-semibold text-foreground group-hover:text-primary">
                    {row.name}
                  </span>
                </p>
                {location ? (
                  <p className="truncate text-[13px] text-muted-foreground">{location}</p>
                ) : canUpdate ? (
                  <Link
                    href={`/developments/${row.id}/edit`}
                    className="relative z-10 rounded-sm text-[13px] font-medium text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
                  >
                    Add location
                  </Link>
                ) : (
                  <p className="text-[13px] text-muted-foreground">No location set</p>
                )}
              </div>
              <PhaseCell status={row.status} />
              <p
                className="min-w-0 truncate text-[13px] lg:text-sm"
                title={row.propertyNames.join(", ")}
              >
                {propertyCount ? (
                  <>
                    <span className="text-foreground">{shown.join(", ")}</span>
                    {propertyCount > shown.length && (
                      <span className="text-muted-foreground">
                        {" "}
                        +{propertyCount - shown.length} more
                      </span>
                    )}
                  </>
                ) : (
                  <span className="text-muted-foreground">No properties yet</span>
                )}
              </p>
              <p className="text-[13px] text-muted-foreground tabular-nums lg:text-right">
                <span className="text-[15px] font-semibold text-foreground">
                  {row.unitCount.toLocaleString()}
                </span>
                <span className="lg:sr-only"> {row.unitCount === 1 ? "unit" : "units"}</span>
              </p>
              <div className="relative z-10 ml-auto flex items-center justify-end gap-2">
                {canUpdate && (
                  <ButtonLink
                    href={`/developments/${row.id}/edit`}
                    variant="secondary"
                    size="sm"
                    className="px-2"
                    aria-label={`Edit ${row.name}`}
                  >
                    <Pencil aria-hidden="true" className="size-3.5" />
                  </ButtonLink>
                )}
                <ButtonLink
                  href={`/developments/${row.id}`}
                  variant="secondary"
                  size="sm"
                  className="gap-1 bg-primary/10 text-primary hover:bg-primary/15"
                >
                  Properties
                  <ChevronRight aria-hidden="true" className="size-3.5" />
                </ButtonLink>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
