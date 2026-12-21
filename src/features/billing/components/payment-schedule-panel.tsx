import { DotBadge, type DotBadgeTone } from "@/components/ui/dot-badge";
import { Panel } from "@/components/ui/panel";
import { cn } from "@/lib/utils/cn";
import { manilaToday } from "@/lib/utils/manila-time";
import { toCents } from "@/lib/utils/money";
import { spreadMisc } from "../lib/computation-sheet";
import { calendarDate, peso } from "../lib/format";
import {
  scheduleCents,
  scheduleStatuses,
  type ScheduleRow,
  type ScheduleStatus,
} from "../lib/payment-schedule";
import { EditScheduleButton } from "./payment-schedule-dialog";

const statusBadge: Record<ScheduleStatus, { label: string; tone: DotBadgeTone }> = {
  paid: { label: "Paid", tone: "green" },
  partial: { label: "Partly paid", tone: "blue" },
  overdue: { label: "Overdue", tone: "red" },
  upcoming: { label: "Upcoming", tone: "gray" },
};

/**
 * One unit's or parking slot's payment schedule, with each row's status from what was paid on
 * it, the earliest rows first. Each payment is split into its price and MCC, as Edit schedule shows
 * it. Shows what is owed now; the full schedule opens on demand.
 */
export function PaymentSchedulePanel({
  dealId,
  section,
  canManage,
}: {
  dealId: string;
  section: {
    id: string;
    label: string;
    total: string;
    monthlyAmortization: string | null;
    misc: string;
    miscOnBalance: boolean;
    paid: string;
    schedule: readonly ScheduleRow[];
    suggested: readonly ScheduleRow[];
    saved: boolean;
  };
  canManage: boolean;
}) {
  const { schedule: rows, saved, total, paid } = section;
  const statuses = scheduleStatuses(rows, paid, manilaToday());
  const mismatch = saved && scheduleCents(rows) !== toCents(total);
  const rowMisc = spreadMisc(rows, toCents(section.misc) ?? 0, section.miscOnBalance);
  const cell = "hidden px-4 py-2.5 text-right whitespace-nowrap sm:table-cell";
  const paidCount = statuses.filter((status) => status === "paid").length;
  const overdue = statuses.filter((status) => status === "overdue").length;
  // What needs attention: every overdue row, then the next few still owed.
  const owed = rows.flatMap((_, index) => (statuses[index] === "paid" ? [] : [index]));
  const next = owed[0];
  const open = owed.slice(0, Math.max(3, overdue + 1));
  const table = (shown: readonly number[]) => (
    <table className="w-full text-[13px] tabular-nums">
      <thead className="sticky top-0 bg-card">
        <tr className="border-b border-border/40 text-[12px] text-muted-foreground">
          <th scope="col" className="px-4 py-2 text-left font-normal">
            Due
          </th>
          <th scope="col" className="px-4 py-2 text-left font-normal">
            Payment
          </th>
          <th scope="col" className="hidden px-4 py-2 text-right font-normal sm:table-cell">
            Price
          </th>
          <th scope="col" className="hidden px-4 py-2 text-right font-normal sm:table-cell">
            MCC
          </th>
          <th scope="col" className="px-4 py-2 text-right font-normal">
            Total
          </th>
          <th scope="col" className="px-4 py-2 text-right font-normal">
            <span className="sr-only">Status</span>
          </th>
        </tr>
      </thead>
      <tbody className="divide-y divide-border/40">
        {shown.map((index) => {
          const row = rows[index];
          const badge = statusBadge[statuses[index]];
          return (
            <tr key={index}>
              <td className="px-4 py-2.5 whitespace-nowrap">{calendarDate(row.dueOn)}</td>
              <td className="px-4 py-2.5 break-words">{row.label}</td>
              <td className={cell}>{peso(((toCents(row.amount) ?? 0) - rowMisc[index]) / 100)}</td>
              <td className={cell}>{peso(rowMisc[index] / 100)}</td>
              <td className="px-4 py-2.5 text-right font-medium whitespace-nowrap">
                {peso(row.amount)}
              </td>
              <td className="px-4 py-2.5 text-right">
                <DotBadge tone={badge.tone}>{badge.label}</DotBadge>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
  return (
    <Panel
      title={section.label}
      meta={`Paid ${peso(paid)} of ${peso(total)}${saved ? "" : " · Suggested"}`}
      actions={
        canManage && (
          <EditScheduleButton
            dealId={dealId}
            billItemId={section.id}
            label={section.label}
            rows={rows}
            suggested={section.suggested}
            total={total}
            monthlyAmortization={section.monthlyAmortization}
            misc={section.misc}
            miscOnBalance={section.miscOnBalance}
          />
        )
      }
      flush
    >
      {mismatch && (
        <p className="border-b border-border/40 px-4 py-2.5 text-[12.5px] text-red-700 dark:text-red-400">
          Doesn&apos;t add up to the total.
        </p>
      )}
      {rows.length ? (
        <>
          <dl className="grid grid-cols-3 divide-x divide-border/40 border-b border-border/40">
            {[
              ["Paid", `${paidCount} of ${rows.length}`],
              ["Balance", peso(Math.max(0, (toCents(total) ?? 0) - (toCents(paid) ?? 0)) / 100)],
              ["Next due", next === undefined ? "—" : calendarDate(rows[next].dueOn)],
            ].map(([label, value]) => (
              <div key={label} className="min-w-0 px-4 py-2.5">
                <dt className="text-[12px] text-muted-foreground">{label}</dt>
                <dd
                  className={cn(
                    "truncate text-[14px] font-semibold tabular-nums",
                    label === "Next due" && overdue > 0 && "text-red-600 dark:text-red-400",
                  )}
                >
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          {open.length > 0 && table(open)}
          {rows.length > open.length && (
            <details className={cn("group", open.length > 0 && "border-t border-border/40")}>
              <summary className="cursor-pointer list-none px-4 py-2.5 text-center text-[13px] font-medium text-primary hover:underline">
                <span className="group-open:hidden">All {rows.length} payments</span>
                <span className="hidden group-open:inline">Hide</span>
              </summary>
              <div className="max-h-[28rem] overflow-y-auto border-t border-border/40">
                {table(rows.map((_, index) => index))}
              </div>
            </details>
          )}
        </>
      ) : (
        <p className="px-4 py-6 text-center text-[13px] text-muted-foreground">
          No payments scheduled.
        </p>
      )}
    </Panel>
  );
}
