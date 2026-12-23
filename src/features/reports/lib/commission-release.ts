/** How many commission installments a sale pays out over, before the turnover. */
export const COMMISSION_INSTALLMENTS = 30;
/** The part of the commission paid over the installments; the rest is paid at turnover. */
const INSTALLMENT_SHARE = 0.15;
/** Withholding tax on every release. */
export const COMMISSION_TAX_RATE = 0.1;

const cents = (value: number) => Math.round(value * 100) / 100;

/**
 * One person's commission on one sale, released as the buyer pays: 15% of it over 30 installments
 * (one per monthly payment the buyer has made), the rest at turnover (once the buyer has paid in
 * full). The incentive is released when the sale is won. Tax is withheld from what is released.
 */
export function commissionRelease(input: {
  /** The commission without the incentive. */
  commission: number;
  incentive: number;
  monthsPaid: number;
  fullyPaid: boolean;
}) {
  const perInstallment = cents((input.commission * INSTALLMENT_SHARE) / COMMISSION_INSTALLMENTS);
  const turnover = cents(input.commission - perInstallment * COMMISSION_INSTALLMENTS);
  // Paying in full releases every installment, even on a schedule with fewer months.
  const installmentsReleased = input.fullyPaid
    ? COMMISSION_INSTALLMENTS
    : Math.max(0, Math.min(COMMISSION_INSTALLMENTS, Math.floor(input.monthsPaid)));
  const released = cents(
    perInstallment * installmentsReleased + (input.fullyPaid ? turnover : 0) + input.incentive,
  );
  const tax = cents(released * COMMISSION_TAX_RATE);
  return {
    perInstallment,
    installmentsReleased,
    turnover,
    turnoverReleased: input.fullyPaid,
    released,
    tax,
    net: cents(released - tax),
    pending: cents(input.commission + input.incentive - released),
  };
}

/** Whether a recalculation would change who is paid or how much, to the centavo. */
export function sharesChanged(
  now: readonly { userId: string; amount: number }[],
  next: readonly { userId: string; amount: number }[],
): boolean {
  const key = (shares: readonly { userId: string; amount: number }[]) =>
    shares
      .map((share) => `${share.userId}:${share.amount.toFixed(2)}`)
      .sort()
      .join("|");
  return key(now) !== key(next);
}

type ProgressRow = { label: string; amount: string };
type Progress = { monthsPaid: number; fullyPaid: boolean };

/**
 * How far a buyer has paid one schedule: the monthly payments fully covered (the reservation and
 * the Balance don't count) and whether all of it is paid. Paid amounts cover the earliest first.
 */
export function scheduleProgress(rows: readonly ProgressRow[], paid: number): Progress {
  let left = Math.round(paid * 100);
  let monthsPaid = 0;
  let fullyPaid = rows.length > 0;
  for (const row of rows) {
    const due = Math.round(Number(row.amount) * 100);
    const covered = Math.min(left, due);
    left -= covered;
    const done = covered >= due;
    if (!done) fullyPaid = false;
    if (done && row.label !== "Reservation" && row.label !== "Balance") monthsPaid += 1;
  }
  return { monthsPaid, fullyPaid };
}

/** A sale with several units releases a month once every unit has paid it, and turnover once all are paid. */
export function combinedProgress(lines: readonly Progress[]): Progress {
  if (!lines.length) return { monthsPaid: 0, fullyPaid: false };
  return {
    monthsPaid: Math.min(...lines.map((line) => line.monthsPaid)),
    fullyPaid: lines.every((line) => line.fullyPaid),
  };
}
