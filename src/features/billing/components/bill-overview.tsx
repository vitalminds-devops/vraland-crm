import Link from "next/link";
import type { ReactNode } from "react";
import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import type { BillFigures, DealBill } from "../lib/bill-figures";
import { billTabHref, dueIn, type nextDue, type requirementItems } from "../lib/bill-tabs";
import { calendarDate, peso } from "../lib/format";
import { BillBalance } from "./bill-balance";
import { SignedCtsUpload } from "./signed-cts-upload";

const shown = 4;

/** The bill at a glance: balance, the next payment due, and the requirements still missing. */
export function BillOverview({
  bill,
  figures,
  next,
  today,
  recordNext,
  requirements,
  canUploadDocuments,
  canUploadCts,
}: {
  bill: DealBill;
  figures: BillFigures;
  next: ReturnType<typeof nextDue>;
  today: string;
  /** Record payment for the next due line, when the viewer may. */
  recordNext: ReactNode;
  requirements: ReturnType<typeof requirementItems>;
  canUploadDocuments: boolean;
  canUploadCts: boolean;
}) {
  const due = next && dueIn(next.dueOn, today);
  const missing = requirements.filter((item) => !item.documentId);
  const waiting = bill.billId ? bill.waitingReceipts.length : 0;
  const rowClass = "flex min-h-11 items-center gap-2 px-4 py-2.5";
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
      {(missing.length > 0 || waiting > 0) && (
        <Panel
          title="Requirements"
          meta={`${requirements.length - missing.length} / ${requirements.length} received`}
          flush
        >
          <ul className="divide-y divide-border/40 text-[13px]">
            {waiting > 0 && (
              <li>
                <Link
                  href={billTabHref(bill.dealId, "payments")}
                  className={cn(rowClass, "font-medium text-primary hover:underline")}
                >
                  Record {waiting} waiting AR{waiting > 1 ? "s" : ""}
                </Link>
              </li>
            )}
            {missing.slice(0, shown).map((item) => (
              <li key={item.id} className={rowClass}>
                <span title={item.label} className="min-w-0 flex-1 truncate">
                  {item.label}
                </span>
                <SignedCtsUpload
                  dealId={bill.dealId}
                  billItemId={item.id}
                  requirementId={item.line ? undefined : item.id}
                  documentId={null}
                  canUpload={item.line ? canUploadCts : canUploadDocuments}
                />
              </li>
            ))}
          </ul>
          {missing.length > shown && (
            <Link
              href={billTabHref(bill.dealId, "documents")}
              className="block border-t border-border/40 px-4 py-2.5 text-center text-[13px] font-medium text-primary hover:underline"
            >
              Show {missing.length - shown} more
            </Link>
          )}
        </Panel>
      )}
    </>
  );
}
