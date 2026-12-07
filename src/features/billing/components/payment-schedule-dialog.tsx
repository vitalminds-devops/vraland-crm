"use client";

import { CalendarRange, Pencil, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import { MoneyInput } from "@/components/ui/money-input";
import { notify } from "@/components/ui/toast";
import { cn } from "@/lib/utils/cn";
import { toCents } from "@/lib/utils/money";
import { savePaymentSchedule } from "../actions/payment-schedule.actions";
import { peso } from "../lib/format";
import {
  addMonths,
  defaultSchedule,
  MAX_SCHEDULE_ROWS,
  monthlyDates,
  scheduleCents,
  type ScheduleRow,
} from "../lib/payment-schedule";
import { Modal } from "./payment-dialogs";

type Row = ScheduleRow & { key: number };
let nextKey = 0;
const keyed = (rows: readonly ScheduleRow[]): Row[] =>
  rows.map((row) => ({ ...row, key: nextKey++ }));

/**
 * Edits one unit's or parking slot's payment schedule row by row, starting from the saved or
 * suggested one.
 */
export function EditScheduleButton({
  dealId,
  billItemId,
  label,
  rows: initial,
  suggested,
  total,
  monthlyAmortization,
}: {
  dealId: string;
  /** The bill line (unit or parking slot) it schedules. */
  billItemId: string;
  label: string;
  rows: readonly ScheduleRow[];
  /** The schedule made from the quoted terms, for Reset. */
  suggested: readonly ScheduleRow[];
  total: string;
  monthlyAmortization: string | null;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [firstDue, setFirstDue] = useState("");
  const [monthCount, setMonthCount] = useState("");
  const [monthly, setMonthly] = useState("");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const difference = (toCents(total) ?? 0) - scheduleCents(rows);
  const update = (key: number, change: Partial<ScheduleRow>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...change } : row)));

  return (
    <>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        className="gap-1.5"
        onClick={() => {
          setRows(keyed(initial));
          setFirstDue(initial[0]?.dueOn ?? suggested[0]?.dueOn ?? "");
          setMonthCount(
            String(
              Math.max(
                1,
                initial.filter((row) => row.label !== "Reservation" && row.label !== "Balance")
                  .length,
              ),
            ),
          );
          setMonthly(
            monthlyAmortization ??
              initial.find((row) => row.label !== "Reservation" && row.label !== "Balance")
                ?.amount ??
              "",
          );
          setError(undefined);
          setOpen(true);
        }}
      >
        <Pencil aria-hidden="true" className="size-3.5" /> Edit schedule
      </Button>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title={`Payment schedule · ${label}`}
        description={`Total: ${peso(total)}`}
        className="max-h-[calc(100dvh-2rem)] max-w-2xl overflow-y-auto"
      >
        <form
          className="mt-4 grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            setError(undefined);
            start(async () => {
              const result = await savePaymentSchedule({
                dealId,
                billItemId,
                rows: rows.map(({ label, dueOn, amount }) => ({ label, dueOn, amount })),
              });
              if (!result.success) {
                setError(result.error.message);
                notify("Schedule was not saved", "error", { description: result.error.message });
                return;
              }
              setOpen(false);
              notify("Schedule saved.", "success");
              router.refresh();
            });
          }}
        >
          {rows.length > 1 && (
            // Bulk dates: every payment one month after the one before it.
            <div className="flex flex-wrap items-end gap-2 rounded-lg bg-muted/50 p-3">
              <label className="grid min-w-0 flex-1 gap-1.5 text-[12.5px] font-medium">
                First due date
                <DatePicker
                  value={firstDue}
                  onChange={(event) => setFirstDue(event.target.value)}
                />
              </label>
              <Button
                type="button"
                variant="secondary"
                className="gap-1.5"
                disabled={!firstDue}
                onClick={() => setRows((current) => monthlyDates(current, firstDue))}
              >
                <CalendarRange aria-hidden="true" className="size-4" /> Set all dates
              </Button>
            </div>
          )}
          <div className="grid gap-2 rounded-lg bg-muted/50 p-3 sm:grid-cols-[6rem_minmax(0,1fr)_auto] sm:items-end">
            <label className="grid gap-1.5 text-[12.5px] font-medium">
              Months
              <Input
                type="number"
                min={1}
                max={MAX_SCHEDULE_ROWS - 2}
                step={1}
                value={monthCount}
                onChange={(event) => setMonthCount(event.target.value)}
              />
            </label>
            <label className="grid min-w-0 gap-1.5 text-[12.5px] font-medium">
              Monthly payment (₱)
              <MoneyInput value={monthly} onValueChange={setMonthly} />
            </label>
            <Button
              type="button"
              variant="secondary"
              disabled={pending}
              onClick={() => {
                const months = Number(monthCount);
                if (!Number.isInteger(months) || months < 1 || months > MAX_SCHEDULE_ROWS - 2) {
                  setError(`Enter between 1 and ${MAX_SCHEDULE_ROWS - 2} months.`);
                  return;
                }
                if ((toCents(monthly) ?? 0) <= 0 || !firstDue) {
                  setError("Enter a monthly payment and a first due date.");
                  return;
                }
                const reservation = rows.find((row) => row.label === "Reservation");
                setRows(
                  keyed(
                    // Re-dated from firstDue so a month-end day (Mar 31) never drifts to the 28th.
                    monthlyDates(
                      defaultSchedule({
                        total,
                        reservationFee: reservation?.amount ?? null,
                        monthlyAmortization: monthly,
                        startOn: firstDue,
                        months,
                      }),
                      firstDue,
                    ),
                  ),
                );
                setError(undefined);
              }}
            >
              Set months
            </Button>
            <p className="text-xs text-muted-foreground sm:col-span-3">
              Reservation stays separate. Any remaining amount becomes Balance after the last
              monthly payment.
            </p>
          </div>
          <ol className="grid gap-2">
            {rows.map((row, index) => (
              <li
                key={row.key}
                className="grid grid-cols-[1fr_auto] gap-2 sm:grid-cols-[minmax(0,1fr)_10rem_9rem_auto]"
              >
                <Input
                  aria-label={`Payment ${index + 1}`}
                  required
                  maxLength={60}
                  value={row.label}
                  onChange={(event) => update(row.key, { label: event.target.value })}
                  className="col-span-2 sm:col-span-1"
                />
                <DatePicker
                  aria-label={`Payment ${index + 1} due date`}
                  required
                  value={row.dueOn}
                  onChange={(event) => update(row.key, { dueOn: event.target.value })}
                />
                <MoneyInput
                  aria-label={`Payment ${index + 1} amount`}
                  required
                  value={row.amount}
                  onValueChange={(amount) => update(row.key, { amount })}
                  className="text-right"
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove payment ${index + 1}`}
                  onClick={() => setRows((current) => current.filter((r) => r.key !== row.key))}
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                </Button>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              className="gap-1.5"
              onClick={() =>
                setRows((current) => {
                  const last = current.at(-1);
                  return [
                    ...current,
                    ...keyed([
                      {
                        label: `Payment ${current.length + 1}`,
                        dueOn: last ? addMonths(last.dueOn, 1) : (suggested[0]?.dueOn ?? ""),
                        amount: difference > 0 ? (difference / 100).toFixed(2) : "",
                      },
                    ]),
                  ];
                })
              }
            >
              <Plus aria-hidden="true" className="size-3.5" /> Add payment
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="gap-1.5"
              onClick={() => setRows(keyed(suggested))}
            >
              <RotateCcw aria-hidden="true" className="size-3.5" /> Reset
            </Button>
          </div>
          <p
            className={cn(
              "text-[12.5px] tabular-nums",
              difference ? "text-red-700 dark:text-red-400" : "text-muted-foreground",
            )}
          >
            {difference === 0
              ? `Adds up to ${peso(total)}.`
              : difference > 0
                ? `${peso(difference / 100)} left to schedule.`
                : `${peso(-difference / 100)} over the total.`}
          </p>
          {error && (
            <p role="alert" className="text-sm text-red-700 dark:text-red-400">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending || difference !== 0 || !rows.length}>
              {pending ? "Saving…" : "Save schedule"}
            </Button>
          </div>
        </form>
      </Modal>
    </>
  );
}
