export const incentiveTypes = ["fixed", "percent", "target"] as const;
export type IncentiveType = (typeof incentiveTypes)[number];

export const incentiveTypeLabels: Record<IncentiveType, string> = {
  fixed: "₱ per sale",
  percent: "% per sale",
  target: "₱ bonus at target",
};

export type Incentive = { type: string | null; amount: number | null; target: number | null };

/**
 * What a role's incentive pays on one won sale. `win` is which win this is for the user in the
 * Manila month (1 for the first); a target bonus is paid once, on the win that reaches it.
 */
export function incentiveFor(incentive: Incentive, base: number, win: number): number {
  const amount = incentive.amount ?? 0;
  if (!(amount > 0)) return 0;
  if (incentive.type === "fixed") return amount;
  if (incentive.type === "percent") return Math.round(base * amount) / 100;
  if (incentive.type === "target") return win === incentive.target ? amount : 0;
  return 0;
}

/** Short summary for Settings → Commissions: "₱5,000 per sale", "1% per sale", "₱10,000 at 5 sales". */
export function incentiveSummary(incentive: Incentive): string | null {
  const amount = incentive.amount ?? 0;
  if (!(amount > 0)) return null;
  const peso = `₱${amount.toLocaleString("en-PH", { maximumFractionDigits: 2 })}`;
  if (incentive.type === "fixed") return `${peso} per sale`;
  if (incentive.type === "percent") return `${amount}% per sale`;
  if (incentive.type === "target" && incentive.target)
    return `${peso} at ${incentive.target} ${incentive.target === 1 ? "sale" : "sales"}`;
  return null;
}
