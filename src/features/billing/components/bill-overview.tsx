import Link from "next/link";
import type { ReactNode } from "react";
import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import type { BillFigures, DealBill } from "../lib/bill-figures";
import { billTabHref, dueIn, type nextDue } from "../lib/bill-tabs";
import { calendarDate, peso } from "../lib/format";
import { BillBalance } from "./bill-balance";

/** The bill at a glance: balance, the next payment due, and the quoted terms. */
export function BillOverview({
  bill,
  figures,
  next,
  today,
  recordNext,
  quoted,
}: {
  bill: DealBill;
  figures: BillFigures;
  next: ReturnType<typeof nextDue>;
  today: string;
  /** Record payment for the next due line, when the viewer may. */
  recordNext: ReactNode;
  /** The terms quoted on Move to Opportunity, when there are any. */
  quoted: ReactNode;
}) {
  const due = next && dueIn(next.dueOn, today);
  const waiting = bill.billId ? bill.waitingReceipts.length : 0;
  return (
    <>
      {bill.billId && <BillBalance bill={bill} figures={figures} />}
      {next && due && (
        <Panel
          title="Next due"
          meta={
            <span className={cn(due.overdue && "font-medium text-red-600 dark:text-red-400")}>
              {due.label}
            </span>
          }
        >
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[16px] font-semibold tabular-nums">{peso(next.amount)}</p>
              <p className="truncate text-[12.5px] text-muted-foreground">
                {`${next.label} · due ${calendarDate(next.dueOn)}`}
              </p>
            </div>
            {recordNext}
          </div>
        </Panel>
      )}
      {waiting > 0 && (
        <Panel title="Waiting ARs" meta={String(waiting)}>
          <Link
            href={billTabHref(bill.dealId, "payments")}
            className="text-[13px] font-medium text-primary hover:underline"
          >
            Record {waiting} waiting AR{waiting > 1 ? "s" : ""}
          </Link>
        </Panel>
      )}
      {quoted}
    </>
  );
}
