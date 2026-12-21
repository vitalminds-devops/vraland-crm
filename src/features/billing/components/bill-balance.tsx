import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import type { BillFigures, DealBill } from "../lib/bill-figures";
import { paidShare, peso } from "../lib/format";

const paidTone = "text-emerald-700 dark:text-emerald-400";

/** The balance due with how much is paid, then paid, bill total and monthly as a strip. */
export function BillBalance({ bill, figures }: { bill: DealBill; figures: BillFigures }) {
  const { balance, monthlyTotal, paidPercent } = figures;
  return (
    <Panel flush>
      <div className="space-y-2 px-4 py-3">
        <p className="text-[12.5px] text-muted-foreground">Balance due</p>
        <p
          className={cn(
            "truncate text-[28px] leading-tight font-semibold tabular-nums",
            balance <= 0 && paidTone,
          )}
        >
          {peso(balance)}
        </p>
        <div
          role="progressbar"
          aria-label="Paid"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(paidPercent)}
          className="h-1.5 overflow-hidden rounded-full bg-muted"
        >
          <div
            className="h-full rounded-full bg-emerald-500"
            style={{ width: `${paidPercent}%` }}
          />
        </div>
        <p className="text-[12px] text-muted-foreground tabular-nums">
          {paidShare(bill.paid, figures.total)} paid
        </p>
      </div>
      <dl className="grid grid-cols-3 divide-x divide-border/40 border-t border-border/40">
        {(
          [
            ["Paid", peso(bill.paid), paidTone],
            ["Bill total", peso(bill.total), ""],
            ["Monthly", monthlyTotal ? peso(monthlyTotal / 100) : "—", ""],
          ] as const
        ).map(([label, value, tone]) => (
          <div key={label} className="min-w-0 px-3 py-2.5 sm:px-4">
            <dt className="text-[12.5px] text-muted-foreground">{label}</dt>
            <dd
              className={cn(
                "mt-0.5 truncate text-[14px] font-semibold tabular-nums sm:text-[16px]",
                tone,
              )}
            >
              {value}
            </dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}
