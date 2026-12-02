"use client";

import { Check, Eye, Minus } from "lucide-react";
import { cn } from "@/lib/utils/cn";
import { unitStatusLabel } from "../lib/unit-codes";

const statusDot: Record<string, string> = {
  available: "bg-brand-4",
  deposit_paid: "bg-orange-500",
  sold: "bg-emerald-500",
};

/** One unit to give or hold back: its tick, code and status, and a photo button when it has one. */
export function AccessUnitTile({
  code,
  status,
  selected,
  heldBack,
  disabled,
  onToggle,
  selectionLabel,
  onPreview,
  unavailableLabel,
}: {
  code: string;
  status: string;
  selected: boolean;
  heldBack: boolean;
  disabled: boolean;
  onToggle: () => void;
  selectionLabel: string;
  onPreview?: () => void;
  unavailableLabel?: string;
}) {
  // A unit that is no longer for sale can be taken away, never newly given.
  const selectionDisabled = disabled || (status !== "available" && !selected);
  return (
    <div
      className={cn(
        "relative rounded-lg border px-2.5 py-2 transition-colors focus-within:ring-2 focus-within:ring-primary/30",
        selected
          ? "border-primary bg-primary/5"
          : heldBack
            ? "border-destructive/50 bg-destructive/5"
            : "border-border/70 bg-card hover:border-primary/40",
        selectionDisabled && "opacity-60",
      )}
    >
      <button
        type="button"
        role="checkbox"
        aria-checked={selected}
        aria-label={selectionLabel}
        disabled={selectionDisabled}
        onClick={onToggle}
        className="absolute inset-0 z-10 rounded-lg focus-visible:outline-none disabled:cursor-not-allowed"
      />
      <div className="flex items-center gap-2">
        <span
          aria-hidden="true"
          className={cn(
            "grid size-4 shrink-0 place-items-center rounded border",
            selected
              ? "border-primary bg-primary text-primary-foreground"
              : heldBack
                ? "border-destructive text-destructive"
                : "border-border bg-card",
          )}
        >
          {selected ? (
            <Check className="size-3" strokeWidth={3} />
          ) : heldBack ? (
            <Minus className="size-3" strokeWidth={3} />
          ) : null}
        </span>
        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">{code}</span>
        {onPreview && (
          <button
            type="button"
            aria-label={`Preview ${code} photo`}
            onClick={onPreview}
            className="relative z-20 -m-1 grid size-6 place-items-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <Eye aria-hidden="true" className="size-3.5" />
          </button>
        )}
      </div>
      <p className="mt-1 flex items-center gap-1.5 truncate text-[11.5px] text-muted-foreground">
        <span
          aria-hidden="true"
          className={cn(
            "size-1.5 shrink-0 rounded-full",
            statusDot[status] ?? "bg-muted-foreground/50",
          )}
        />
        {unavailableLabel ?? (heldBack ? "Held back" : unitStatusLabel(status))}
      </p>
    </div>
  );
}
