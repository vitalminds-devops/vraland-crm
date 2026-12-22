export type CommissionLink = {
  roleId: string;
  parentRoleId: string;
  sellerRate: number;
  parentRate: number;
};

export type CommissionShare = {
  recipient: "seller" | "broker";
  roleId: string;
  rate: number;
  amount: number;
};

/**
 * Splits a won sale by Settings → Commissions. A link between the seller's role and the broker's
 * pays both sides. Without one (no broker, or no link to their role) the seller earns their own
 * role's rate and the broker nothing. Zero-rate shares are dropped.
 */
export function commissionSplit(input: {
  base: number;
  sellerRoleIds: string[];
  /** The broker's roles; empty when the broker holds none. */
  brokerRoleIds: string[];
  roleRates: ReadonlyMap<string, number | null>;
  links: CommissionLink[];
}): CommissionShare[] {
  const share = (recipient: CommissionShare["recipient"], roleId: string, rate: number) => ({
    recipient,
    roleId,
    rate,
    amount: Math.round(input.base * rate) / 100,
  });
  // Someone holding several roles is paid by the best one, the same every time: the link paying
  // the seller most (then the broker most), else the seller's highest own rate. Ties go to the
  // role id, so the database's row order never decides.
  const byId = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
  const [link] = input.links
    .filter(
      (l) => input.sellerRoleIds.includes(l.roleId) && input.brokerRoleIds.includes(l.parentRoleId),
    )
    .sort(
      (a, b) =>
        b.sellerRate - a.sellerRate ||
        b.parentRate - a.parentRate ||
        byId(a.roleId, b.roleId) ||
        byId(a.parentRoleId, b.parentRoleId),
    );
  const shares = link
    ? [
        share("seller", link.roleId, link.sellerRate),
        share("broker", link.parentRoleId, link.parentRate),
      ]
    : input.sellerRoleIds
        .flatMap((roleId) => {
          const rate = input.roleRates.get(roleId);
          // A role without a rate, or at 0%, must not hide another role the seller holds that pays.
          return rate == null || rate <= 0 ? [] : [share("seller", roleId, rate)];
        })
        .sort((a, b) => b.rate - a.rate || byId(a.roleId, b.roleId))
        .slice(0, 1);
  return shares.filter((s) => s.rate > 0);
}
