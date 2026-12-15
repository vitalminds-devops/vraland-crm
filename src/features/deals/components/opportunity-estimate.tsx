"use client";

import { FigureTable } from "@/components/common/figure-table";
import { cn } from "@/lib/utils/cn";
import { formatAmount } from "@/lib/utils/money";

import type { getOpportunityEstimate } from "../actions/opportunity.actions";
import { estimateLines } from "../lib/estimate-lines";

export type OpportunityEstimate = Awaited<ReturnType<typeof getOpportunityEstimate>>;

/** The expected amount for the picked units and parking, or why it can't be worked out yet. */
export function OpportunityEstimatePanel({
  estimate,
  propertyId,
  unitIds,
  hasParking,
  onUnitIdsChange,
  droppedPicks,
}: {
  estimate: OpportunityEstimate | null;
  propertyId: string | null;
  unitIds: string[];
  /** Parking alone is enough to work out a total. */
  hasParking: boolean;
  onUnitIdsChange: (ids: string[]) => void;
  droppedPicks: number;
}) {
  return (
    <div className="rounded-lg border border-primary/20 bg-primary/5 p-4" aria-live="polite">
      <h3 className="text-sm font-semibold">Expected amount</h3>
      {estimate?.success ? (
        <EstimateTable estimate={estimate} />
      ) : (
        <p className={cn("mt-2 text-sm", estimate ? "text-destructive" : "text-muted-foreground")}>
          {estimate && !estimate.success ? (
            <>
              {estimate.message}{" "}
              {"unavailableUnitIds" in estimate && estimate.unavailableUnitIds && (
                <button
                  type="button"
                  className="font-medium underline underline-offset-2"
                  onClick={() =>
                    onUnitIdsChange(
                      unitIds.filter((id) => !estimate.unavailableUnitIds?.includes(id)),
                    )
                  }
                >
                  Remove them
                </button>
              )}
            </>
          ) : propertyId && (unitIds.length || hasParking) ? (
            "Calculating…"
          ) : (
            "Select a unit or parking to see the total."
          )}
        </p>
      )}
      {droppedPicks > 0 && (
        <p className="mt-2 text-xs text-muted-foreground">
          {droppedPicks} earlier {droppedPicks === 1 ? "pick was" : "picks were"} no longer
          available and {droppedPicks === 1 ? "was" : "were"} removed.
        </p>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        From each unit&apos;s and slot&apos;s price and fees. They stay available until the
        reservation fee is paid.
      </p>
    </div>
  );
}

/**
 * A line per unit, House improvement and parking slot: price, reservation fee and monthly
 * amortization, then the totals the opportunity is quoted.
 */
export function EstimateTable({
  estimate,
}: {
  estimate: Extract<OpportunityEstimate, { success: true }>;
}) {
  const { lines, total } = estimateLines(estimate);
  const money = (cents: number | null) =>
    cents === null ? null : formatAmount((cents / 100).toFixed(2), estimate.currency);
  return (
    <div className="-mx-4 mt-3 border-y border-primary/20">
      <FigureTable
        label="Expected amount"
        columns={["Price", "Reservation", "Monthly"]}
        rows={[
          ...lines.map((line) => ({
            key: line.key,
            label: line.label,
            detail: line.detail,
            values: [
              money(line.price),
              money(line.reservationFee),
              money(line.monthlyAmortization),
            ],
          })),
          {
            key: "total",
            tone: "total" as const,
            label: "Total",
            detail: estimate.buildingTitle,
            values: [
              money(total.price),
              money(total.reservationFee || null),
              money(total.monthlyAmortization || null),
            ],
          },
        ]}
      />
      {estimate.missingFee && (
        <p role="note" className="px-4 py-2 text-xs text-amber-700 dark:text-amber-400">
          {estimate.missingFee}
        </p>
      )}
    </div>
  );
}
