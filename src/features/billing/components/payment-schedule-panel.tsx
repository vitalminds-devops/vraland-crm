import { DotBadge, type DotBadgeTone } from "@/components/ui/dot-badge";
import { Panel } from "@/components/ui/panel";
import { manilaToday } from "@/lib/utils/manila-time";
import { toCents } from "@/lib/utils/money";
import { calendarDate, peso } from "../lib/format";
import {
  scheduleCents,
  scheduleStatuses,
  type ScheduleRow,
  type ScheduleStatus,
} from "../lib/payment-schedule";
import { splitSchedule } from "../lib/parking-lines";
import { EditScheduleButton } from "./payment-schedule-dialog";

const statusBadge: Record<ScheduleStatus, { label: string; tone: DotBadgeTone }> = {
  paid: { label: "Paid", tone: "green" },
  partial: { label: "Partly paid", tone: "blue" },
  overdue: { label: "Overdue", tone: "red" },
  upcoming: { label: "Upcoming", tone: "gray" },
};

/**
 * The bill's payment schedule with each row's status, paying the earliest rows first. With parking
 * on the bill, each payment also shows its units and parking parts, as the CTS splits it.
 */
export function PaymentSchedulePanel({
  dealId,
  rows,
  saved,
  suggested,
  total,
  paid,
  canManage,
  lines,
}: {
  dealId: string;
  rows: readonly ScheduleRow[];
  saved: boolean;
  suggested: readonly ScheduleRow[];
  total: string;
  paid: string;
  canManage: boolean;
  /** The bill's lines, to split each payment into units and parking. */
  lines: readonly { unitPrice: string; parking?: boolean }[];
}) {
  const statuses = scheduleStatuses(rows, paid, manilaToday());
  const split = lines.some((line) => line.parking) ? splitSchedule(rows, lines) : null;
  const mismatch = saved && scheduleCents(rows) !== toCents(total);
  return (
    <Panel
      title="Payment schedule"
      meta={`${rows.length} ${rows.length === 1 ? "payment" : "payments"}${saved ? "" : " · Suggested"}`}
      actions={
        canManage && (
          <EditScheduleButton dealId={dealId} rows={rows} suggested={suggested} total={total} />
        )
      }
      flush
    >
      {mismatch && (
        <p className="border-b border-border/40 px-4 py-2.5 text-[12.5px] text-red-700 dark:text-red-400">
          Doesn&apos;t add up to the bill total.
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
                <th scope="col" className="px-4 py-2 text-right font-normal">
                  Amount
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
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      {peso(row.amount)}
                      {split && (
                        <span className="mt-0.5 block text-[11.5px] leading-snug text-muted-foreground">
                          Units {peso(split[index].units / 100)}
                          <br />
                          Parking {peso(split[index].parking / 100)}
                        </span>
                      )}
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
