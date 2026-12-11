import { toAmount, toCents } from "@/lib/utils/money";
import { spreadMisc, spreadVat, withoutMisc } from "./computation-sheet";
import { addMonths, defaultSchedule, type ScheduleRow } from "./payment-schedule";

const isMonth = (row: { label: string }) => row.label !== "Reservation" && row.label !== "Balance";

/**
 * A saved schedule made again after its line's figures changed in Edit bill, keeping what staff
 * set: the number of months, the reservation's date and the first due date. The amounts come from
 * the new figures, and the MCC and VAT are spread as Set months spreads them. Without a
 * monthly amount of its own, the line keeps the monthly price part it was scheduled with.
 */
export function reschedule(
  saved: readonly ScheduleRow[],
  line: {
    /** All in cents: what the line comes to, and its MCC and VAT within that. */
    total: number;
    misc: number;
    vat?: number;
    reservationFee: string | null;
    monthlyAmortization: string | null;
  },
  /** Its miscellaneous charges when the schedule was saved, in cents. */
  savedMisc: number,
  /** Its MCC paid with the Balance (set in Edit schedule). */
  miscOnBalance = false,
  /** Its VAT when the schedule was saved, in cents. */
  savedVat = 0,
): ScheduleRow[] {
  const months = saved.filter(isMonth);
  const reservation = saved.find((row) => row.label === "Reservation");
  const startOn = reservation?.dueOn ?? saved[0]?.dueOn;
  if (!startOn) return [...saved];
  const firstDue = months[0]?.dueOn ?? addMonths(startOn, 1);
  const count = Math.max(1, months.length);
  const vat = line.vat ?? 0;
  const price = line.total - line.misc - vat;
  const fee = reservation ? Math.min(price, toCents(line.reservationFee) ?? 0) : 0;
  // Paid off within its months (no Balance): the rest spread evenly over the same number of
  // months, as Set months makes it. With a Balance, the months keep a monthly amount.
  const monthly = saved.some((row) => row.label === "Balance")
    ? (line.monthlyAmortization ??
      withoutMisc(saved, savedMisc, miscOnBalance, savedVat).find(isMonth)?.amount ??
      null)
    : toAmount(Math.ceil((price - fee) / count) / 100);
  const prices = defaultSchedule({
    total: toAmount(price / 100),
    reservationFee: reservation ? line.reservationFee : null,
    monthlyAmortization: monthly,
    startOn,
    months: count,
  });
  // The months (and Balance) follow the first due date one month apart, as Set months dates them.
  let month = 0;
  const dated = prices.map((row) =>
    row.label === "Reservation" ? row : { ...row, dueOn: addMonths(firstDue, month++) },
  );
  // A Balance kept for the MCC stays, even when the months now pay off the price.
  const withBalance =
    miscOnBalance && line.misc && !dated.some((row) => row.label === "Balance")
      ? [
          ...dated,
          {
            label: "Balance",
            dueOn: addMonths(firstDue, month),
            amount: "0.00",
          },
        ]
      : dated;
  const misc = spreadMisc(withBalance, line.misc, miscOnBalance);
  const vats = spreadVat(withBalance, vat);
  return withBalance.map((row, index) => ({
    ...row,
    amount: toAmount(((toCents(row.amount) ?? 0) + misc[index] + vats[index]) / 100),
  }));
}
