import { DotBadge } from "@/components/ui/dot-badge";
import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import type { BillFigures, DealBill } from "../lib/bill-figures";
import { billStatusBadge, peso } from "../lib/format";

const paidTone = "text-emerald-700 dark:text-emerald-400";

/** The bill's key figures as a strip, with how much is paid. */
export function BillBalance({ bill, figures }: { bill: DealBill; figures: BillFigures }) {
  const badge = billStatusBadge[bill.status];
  const { balance, monthlyTotal, paidPercent } = figures;
  return (
    <Panel title="Balance" actions={<DotBadge tone={badge.tone}>{badge.label}</DotBadge>} flush>
      <dl className="grid grid-cols-2 divide-border/40 sm:grid-cols-4 sm:divide-x">
        {(
          [
            ["Balance due", peso(balance), balance > 0 ? "" : paidTone],
            ["Paid", peso(bill.paid), paidTone],
            ["Bill total", peso(bill.total), ""],
            ["Monthly amortization", monthlyTotal ? peso(monthlyTotal / 100) : "—", ""],
          ] as const
        ).map(([label, value, tone]) => (
          <div key={label} className="min-w-0 px-4 py-3">
            <dt className="text-[12.5px] text-muted-foreground">{label}</dt>
            <dd className={cn("mt-0.5 truncate text-[18px] font-semibold tabular-nums", tone)}>
              {value}
            </dd>
          </div>
        ))}
      </dl>
      <div className="flex items-center gap-3 border-t border-border/40 px-4 py-2.5">
        <div
          role="progressbar"
          aria-label="Paid"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(paidPercent)}
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-emerald-500"
            style={{ width: `${paidPercent}%` }}
          />
        </div>
        <span className="text-[12px] text-muted-foreground tabular-nums">
          {figures.paidLabel}% paid
        </span>
      </div>
    </Panel>
  );
}
