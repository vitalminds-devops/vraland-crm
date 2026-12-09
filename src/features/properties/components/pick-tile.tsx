import { Check } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils/cn";
import { formatMoneyShort } from "@/lib/utils/money";
import { unitStatusLabel, unitStatusToneFor } from "../lib/unit-codes";

/** The tiles' grid: as many columns as fit, each at least 6.5rem. */
export const pickTileGrid =
  "grid max-h-56 grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2 overflow-y-auto p-0.5";

/**
 * A unit or parking slot to pick, tinted its status colour: a tick, its code (and section), and its
 * price, or its status once it is no longer for sale. The caller passes the button's role, label and handlers.
 */
export function PickTile({
  code,
  note,
  price,
  status,
  selected,
  className,
  ...button
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  code: string;
  /** Beside the code, such as the unit's section. */
  note?: ReactNode;
  price?: string | number | null;
  status: string;
  selected: boolean;
}) {
  return (
    <button
      type="button"
      {...button}
      className={cn(
        "min-w-0 rounded-lg border px-2.5 py-2 text-left transition-colors focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
        selected
          ? "border-primary bg-primary/5 ring-1 ring-primary"
          : [unitStatusToneFor(status), "hover:border-primary/40"],
        className,
      )}
    >
      <span className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className={cn(
            "grid size-4 shrink-0 place-items-center rounded border",
            selected ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card",
          )}
        >
          {selected && <Check className="size-3" strokeWidth={3} />}
        </span>
        {/* The identifier always shows whole; the note beside it gives way. */}
        <span className="shrink-0 text-[13px] font-semibold whitespace-nowrap text-foreground">
          {code}
        </span>
        {note}
      </span>
      <span className="mt-1 block truncate text-[12px] font-medium tabular-nums">
        {status !== "available"
          ? unitStatusLabel(status)
          : price
            ? formatMoneyShort(price)
            : "Available"}
      </span>
    </button>
  );
}
