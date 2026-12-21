import { Car } from "lucide-react";
import { Panel } from "@/components/ui/panel";
import { isParkingFloor, soldHeading } from "@/features/billing/lib/parking-lines";
import { unitStatusLabel, unitStatusToneFor } from "@/features/properties/lib/unit-codes";
import { formatAmount } from "@/lib/utils/money";
import type { DealPageData } from "./deal-page-types";

const money = (v: string | null, c: string) => (v ? formatAmount(v, c) : null);

/** The units and parking the opportunity sells, named by what is sold. */
export function DealUnitsPanel({
  data,
  actions,
}: {
  data: DealPageData;
  actions?: React.ReactNode;
}) {
  const d = data.deal;
  const place = [data.developmentName, data.propertyTitle].filter(Boolean).join(" · ");
  // A unit on a floor named Parking counts as parking.
  const sold = data.units.length + data.parking.length > 0;
  const hasUnits = data.units.some((unit) => !isParkingFloor(unit.floorLabel));
  const hasParking =
    data.parking.length > 0 || data.units.some((unit) => isParkingFloor(unit.floorLabel));

  return (
    <Panel
      title={soldHeading(hasUnits, hasParking, true)}
      meta={sold ? place : undefined}
      actions={actions}
    >
      {sold ? (
        <div className="space-y-2.5">
          <ul className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
            {data.units.map((unit) => (
              <li
                key={unit.id}
                className={`rounded-lg border px-3 py-2 ${unitStatusToneFor(unit.status)}`}
              >
                <p className="flex items-baseline justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-1.5 text-[13px] font-semibold">
                    {isParkingFloor(unit.floorLabel) ? (
                      <>
                        <Car aria-hidden="true" className="size-3.5 shrink-0" />
                        <span className="truncate">{unit.code}</span>
                      </>
                    ) : (
                      <span className="truncate">Unit {unit.code}</span>
                    )}
                  </span>
                  {unit.price && (
                    <span className="text-[13px] font-semibold tabular-nums">
                      {money(unit.price, d.currency)}
                    </span>
                  )}
                </p>
                <p className="text-[12px] opacity-80">
                  {[unit.floorLabel, unitStatusLabel(unit.status)].filter(Boolean).join(" · ")}
                </p>
              </li>
            ))}
            {data.parking.map((slot) => (
              <li key={slot.id} className="rounded-lg border border-border/60 px-3 py-2">
                <p className="flex items-baseline justify-between gap-3">
                  <span className="flex min-w-0 items-center gap-1.5 text-[13px] font-semibold">
                    <Car aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate">{slot.code}</span>
                  </span>
                  {slot.price && (
                    <span className="text-[13px] font-semibold tabular-nums">
                      {money(slot.price, d.currency)}
                    </span>
                  )}
                </p>
                <p className="text-[12px] text-muted-foreground">Parking</p>
              </li>
            ))}
          </ul>
          {data.parking.length > 0 &&
            !data.parking.some((slot) => slot.price) &&
            d.parkingAmount && (
              <p className="text-[12px] text-muted-foreground tabular-nums">
                Parking {money(d.parkingAmount, d.currency)}
              </p>
            )}
        </div>
      ) : (
        <p className="py-2 text-center text-[13px] text-muted-foreground">
          {data.stageSlug === "leads"
            ? "Units are picked when this lead moves to Opportunity."
            : "No units selected."}
        </p>
      )}
    </Panel>
  );
}
