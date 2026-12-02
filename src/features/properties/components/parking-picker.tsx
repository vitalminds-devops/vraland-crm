"use client";

import { Car, Check } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { formatMoney, formatMoneyShort } from "@/lib/utils/money";
import { unitStatusLabel, unitStatusToneFor } from "../lib/unit-codes";
import { PickTile, pickTileGrid } from "./pick-tile";

/** What a slot says on hover and to screen readers: its type, price, fee and monthly amount. */
const slotDetails = (slot: {
  price?: string | null;
  reservationFee?: string | null;
  monthlyAmortization?: string | null;
  parkingTypeName?: string | null;
}) => [
  slot.parkingTypeName,
  formatMoney(slot.price),
  slot.reservationFee && `Reservation fee ${formatMoney(slot.reservationFee)}`,
  slot.monthlyAmortization && `Monthly ${formatMoney(slot.monthlyAmortization)}`,
];

/** Parking bays to tick for a partial grant; lit bays are given. */
export function ParkingPicker({
  slots,
  selectedIds,
  onToggle,
  disabled = false,
  selectionLabel = "given",
  availableOnly = true,
  compact = false,
}: {
  slots: {
    id: string;
    code: string;
    status: string;
    accessible: boolean;
    price?: string | null;
    reservationFee?: string | null;
    monthlyAmortization?: string | null;
    parkingTypeName?: string | null;
  }[];
  selectedIds: string[];
  onToggle: (slotId: string) => void;
  disabled?: boolean;
  selectionLabel?: "given" | "selected";
  availableOnly?: boolean;
  compact?: boolean;
}) {
  const selected = new Set(selectedIds);
  // Slots not shared with the viewer are left out entirely, unless already picked.
  const shown = slots.filter((slot) => slot.accessible || selected.has(slot.id));

  return (
    <div className="space-y-2">
      {!compact && (
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-[13px] font-semibold">Parking</h3>
          <span className="text-[12px] text-muted-foreground tabular-nums">
            {shown.filter((slot) => selected.has(slot.id)).length} of {shown.length}{" "}
            {selectionLabel}
          </span>
        </div>
      )}
      <ul
        className={
          compact
            ? pickTileGrid
            : "grid grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-3 rounded-xl border border-border/60 bg-card p-3"
        }
      >
        {shown.map((slot) => {
          const on = selected.has(slot.id);
          const locked =
            disabled ||
            (!slot.accessible && !on) ||
            (availableOnly && slot.status !== "available" && !on);
          const label = [`Parking ${slot.code}`, ...slotDetails(slot), unitStatusLabel(slot.status)]
            .filter(Boolean)
            .join(", ");
          const title = [slot.code, ...slotDetails(slot), unitStatusLabel(slot.status)]
            .filter(Boolean)
            .join(" · ");
          if (compact)
            return (
              <li key={slot.id} className="min-w-0">
                <PickTile
                  code={slot.code}
                  price={slot.price}
                  status={slot.status}
                  selected={on}
                  aria-pressed={on}
                  aria-label={label}
                  title={title}
                  disabled={locked}
                  onClick={() => onToggle(slot.id)}
                  className="w-full"
                />
              </li>
            );
          return (
            <li key={slot.id} className="min-w-0">
              <button
                type="button"
                aria-pressed={on}
                aria-label={label}
                disabled={locked}
                onClick={() => onToggle(slot.id)}
                title={title}
                className={cn(
                  "relative grid min-h-32 min-w-0 w-full place-items-center gap-2 rounded-xl border p-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  on
                    ? "border-primary bg-primary/5 text-primary ring-1 ring-primary"
                    : "border-border bg-card text-foreground hover:border-primary/40 hover:bg-muted/30",
                  locked && "cursor-not-allowed opacity-50",
                )}
              >
                {on && (
                  <Check
                    aria-hidden="true"
                    className="absolute top-2 right-2 size-4 text-primary"
                  />
                )}
                <Car
                  aria-hidden="true"
                  className="size-6 text-muted-foreground"
                  strokeWidth={1.5}
                />
                <span className="max-w-full truncate">{slot.code}</span>
                {slot.price && (
                  <span className="text-xs font-normal text-muted-foreground tabular-nums">
                    {formatMoneyShort(slot.price)}
                  </span>
                )}
                {slot.parkingTypeName && (
                  <span className="max-w-full truncate text-xs font-normal text-muted-foreground">
                    {slot.parkingTypeName}
                  </span>
                )}
                <span
                  className={cn(
                    "rounded-full border px-2 py-0.5 text-xs font-medium",
                    unitStatusToneFor(slot.status),
                  )}
                >
                  {unitStatusLabel(slot.status)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
