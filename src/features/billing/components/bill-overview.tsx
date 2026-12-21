import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { DotBadge } from "@/components/ui/dot-badge";
import { Panel } from "@/components/ui/panel";
import type { BillFigures, DealBill } from "../lib/bill-figures";
import { billTabHref, type billToDo, type nextDue } from "../lib/bill-tabs";
import { calendarDate, peso } from "../lib/format";
import { BillBalance } from "./bill-balance";
import { BillPaymentsPanel } from "./bill-payments-panel";

/** The bill at a glance: balance, the next payment due, what is left to do, the latest payments. */
export function BillOverview({
  bill,
  figures,
  next,
  todo,
}: {
  bill: DealBill;
  figures: BillFigures;
  next: ReturnType<typeof nextDue>;
  todo: ReturnType<typeof billToDo>;
}) {
  return (
    <>
      {bill.billId && <BillBalance bill={bill} figures={figures} />}
      {next && (
        <Panel title="Next due" actions={next.overdue && <DotBadge tone="red">Overdue</DotBadge>}>
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-[13px]">
            <span className="min-w-0 font-medium">{next.label}</span>
            <span className="tabular-nums">
              <span className="text-muted-foreground">{calendarDate(next.dueOn)} · </span>
              <span className="font-semibold">{peso(next.amount)}</span>
            </span>
          </div>
        </Panel>
      )}
      <Panel title="To do" meta={todo.length ? String(todo.length) : undefined} flush>
        {todo.length ? (
          <ul className="divide-y divide-border/40 text-[13px]">
            {todo.map((item) => (
              <li key={item.key}>
                <Link
                  href={billTabHref(bill.dealId, item.tab)}
                  className="flex min-h-11 items-center gap-2 px-4 py-2 hover:bg-muted/50"
                >
                  <span className="min-w-0 flex-1 truncate">{item.label}</span>
                  <ChevronRight aria-hidden="true" className="size-4 text-muted-foreground" />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="px-4 py-6 text-center text-[13px] text-muted-foreground">
            Nothing left to do.
          </p>
        )}
      </Panel>
      <BillPaymentsPanel
        bill={bill}
        sections={figures.sections}
        title="Latest payments"
        limit={3}
        more={
          <Link
            href={billTabHref(bill.dealId, "payments")}
            className="block border-t border-border/40 px-4 py-2.5 text-[13px] font-medium text-primary hover:underline"
          >
            All payments
          </Link>
        }
      />
    </>
  );
}
