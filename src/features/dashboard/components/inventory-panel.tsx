import Link from "next/link";
import { cn } from "@/lib/utils/cn";
import { propertyStatusTone } from "@/features/properties/lib/property-list";
import type { DashboardData } from "../queries/dashboard.queries";

const statusLabel = (status: string) =>
  status.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());

/** "7 / 141" with "134 available" under it: one half of the sold strip. */
function Sold({
  label,
  sold,
  total,
  available,
}: {
  label: string;
  sold: number;
  total: number;
  available: number;
}) {
  return (
    <div className="px-4 py-3 sm:px-5">
      <dt className="text-[12.5px] text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 tabular-nums">
        <span className="text-[18px] leading-tight font-semibold">{sold.toLocaleString()}</span>
        <span className="text-[13px] text-muted-foreground"> / {total.toLocaleString()}</span>
        <span className="block text-[12.5px] text-muted-foreground">
          {available.toLocaleString()} available
        </span>
      </dd>
    </div>
  );
}

/**
 * The Dashboard's inventory: units and parking sold out of all, then each property with its
 * status and how many of its units are sold. Either part is left out without its permission.
 */
export function InventoryPanel({
  kpis,
  soldByType,
  properties,
}: {
  kpis: DashboardData["kpis"] | null;
  /** Units sold by type name; shown with the sold figures. */
  soldByType?: DashboardData["soldByType"];
  properties: DashboardData["propertyUnits"] | null;
}) {
  return (
    <div className="-m-4 border-t border-border/60 sm:-m-5">
      {kpis && (
        <dl className="grid grid-cols-2 divide-x divide-border/60 border-b border-border/60">
          <Sold
            label="Units sold"
            sold={kpis.soldUnits}
            total={kpis.totalUnits}
            available={kpis.availableUnits}
          />
          <Sold
            label="Parking sold"
            sold={kpis.soldParking}
            total={kpis.totalParking}
            available={kpis.availableParking}
          />
        </dl>
      )}
      {kpis && soldByType && soldByType.length > 0 && (
        <div className="border-b border-border/60 px-4 py-3 sm:px-5">
          <h3 className="text-[12.5px] text-muted-foreground">Units sold by type</h3>
          <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-2">
            {soldByType.map((type) => (
              <div key={type.name} className="tabular-nums">
                <dt className="text-[12.5px] text-muted-foreground">{type.name}</dt>
                <dd>
                  <span className="text-[16px] font-semibold">{type.sold.toLocaleString()}</span>
                  <span className="text-[13px] text-muted-foreground">
                    {" "}
                    / {type.total.toLocaleString()}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
      )}
      {properties &&
        (properties.length === 0 ? (
          <p className="px-4 py-6 text-center text-[13px] text-muted-foreground sm:px-5">
            No properties yet.
          </p>
        ) : (
          <div>
            <div
              aria-hidden="true"
              className="hidden grid-cols-[minmax(0,1fr)_6rem_8rem] gap-3 border-b border-border/60 px-4 py-2 text-[12px] text-muted-foreground sm:grid sm:px-5"
            >
              <span>Property</span>
              <span>Status</span>
              <span className="text-right">Units sold</span>
            </div>
            <ul className="divide-y divide-border/60">
              {properties.map((property) => {
                const empty = property.units === 0;
                return (
                  <li
                    key={property.id}
                    // Phones: the name on its own line, status and units sold under it.
                    className="grid grid-cols-[minmax(0,1fr)_8rem] items-center gap-x-3 gap-y-1 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_6rem_8rem] sm:gap-y-3 sm:px-5"
                  >
                    <span
                      className={cn(
                        "col-span-2 truncate text-[14px] font-semibold sm:col-span-1",
                        empty && "font-normal text-muted-foreground",
                      )}
                      title={property.title}
                    >
                      {property.title}
                    </span>
                    <span
                      className={cn(
                        "truncate text-[13px]",
                        empty ? "text-muted-foreground" : propertyStatusTone(property.status),
                      )}
                    >
                      <span className="sr-only">Status: </span>
                      {statusLabel(property.status)}
                    </span>
                    {empty ? (
                      <span className="text-right text-[13px] text-muted-foreground">
                        No units yet
                      </span>
                    ) : (
                      <span className="text-right">
                        <span className="text-[13px] tabular-nums">
                          <span className="font-semibold">{property.sold.toLocaleString()}</span>
                          <span className="text-muted-foreground">
                            {" "}
                            / {property.units.toLocaleString()}
                          </span>
                          <span className="sr-only"> units sold</span>
                        </span>
                        <span
                          aria-hidden="true"
                          className="mt-1 block h-1.5 overflow-hidden rounded-full bg-muted"
                        >
                          <span
                            className="block h-full rounded-full bg-emerald-500"
                            style={{
                              width: `${Math.max(property.sold ? 3 : 0, (property.sold / property.units) * 100)}%`,
                            }}
                          />
                        </span>
                      </span>
                    )}
                  </li>
                );
              })}
            </ul>
            {properties[0].total > properties.length && (
              <p className="border-t border-border/60 py-2.5 text-center">
                <Link
                  href="/properties"
                  className="rounded-sm text-[13px] text-muted-foreground underline underline-offset-4 hover:text-foreground"
                >
                  All {properties[0].total.toLocaleString()} properties →
                </Link>
              </p>
            )}
          </div>
        ))}
    </div>
  );
}
