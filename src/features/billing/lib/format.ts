import { formatAmount, toCents } from "@/lib/utils/money";
import type { DotBadgeTone } from "@/components/ui/dot-badge";
import type { BillStatus } from "../queries/billing.queries";

export const peso = (value: string | number | null | undefined) => formatAmount(value) ?? "—";

/** `yyyy-MM-dd` from a date column, shown as a Manila calendar date. */
export const calendarDate = (value: string) =>
  new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));

export const billStatusBadge: Record<BillStatus, { label: string; tone: DotBadgeTone }> = {
  unbilled: { label: "Not billed", tone: "gray" },
  unpaid: { label: "Billed · unpaid", tone: "amber" },
  partial: { label: "Partially paid", tone: "blue" },
  paid: { label: "Fully paid", tone: "green" },
};

/** The status as coloured text, for the bill's header. */
export const billStatusText: Record<BillStatus, string> = {
  unbilled: "text-muted-foreground",
  unpaid: "text-muted-foreground",
  partial: "text-orange-600 dark:text-orange-400",
  paid: "text-emerald-700 dark:text-emerald-400",
};

/** Share of the total paid, rounded down to 0.1% so an unfinished bill never reads 100%. */
export function paidShare(paid: string | number, total: number): string {
  if (total <= 0) return "0%";
  const tenths = Math.floor((Number(paid) / total) * 1000);
  return `${Math.min(tenths, 1000) / 10}%`;
}

/** A column of amounts summed in centavos, so the total has no floating-point drift. */
export function sumAmounts(values: (string | number | null)[]): number {
  return values.reduce<number>((sum, value) => sum + (toCents(value ?? 0) ?? 0), 0) / 100;
}

const plainAmount = new Intl.NumberFormat("en-PH", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** "12,010,000.00": an amount without the peso sign, for columns whose header carries it. */
export const amount = (value: string | number) => plainAmount.format(Number(value));
