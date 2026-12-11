import { DotBadge, type DotBadgeTone } from "@/components/ui/dot-badge";
import { Panel } from "@/components/ui/panel";
import { manilaToday } from "@/lib/utils/manila-time";
import { toCents } from "@/lib/utils/money";
import { spreadMisc, spreadVat } from "../lib/computation-sheet";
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
 * it.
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
    vat: string;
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
  const vatCents = toCents(section.vat) ?? 0;
  const rowVat = spreadVat(rows, vatCents);
  const cell = "hidden px-4 py-2.5 text-right whitespace-nowrap sm:table-cell";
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
            vat={section.vat}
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
        <div className="max-h-[28rem] overflow-y-auto">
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
                {vatCents > 0 && (
                  <th scope="col" className="hidden px-4 py-2 text-right font-normal sm:table-cell">
                    VAT
                  </th>
                )}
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
              {rows.map((row, index) => {
                const badge = statusBadge[statuses[index]];
                return (
                  <tr key={index}>
                    <td className="px-4 py-2.5 whitespace-nowrap">{calendarDate(row.dueOn)}</td>
                    <td className="px-4 py-2.5 break-words">{row.label}</td>
                    <td className={cell}>
                      {peso(((toCents(row.amount) ?? 0) - rowMisc[index] - rowVat[index]) / 100)}
                    </td>
                    {vatCents > 0 && <td className={cell}>{peso(rowVat[index] / 100)}</td>}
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
        </div>
      ) : (
        <p className="px-4 py-6 text-center text-[13px] text-muted-foreground">
          No payments scheduled.
        </p>
      )}
    </Panel>
  );
}
