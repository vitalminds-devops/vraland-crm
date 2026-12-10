/**
 * Which of a contact's deals an AR belongs to: an open one at Opportunity, else at Leads, the
 * most recently updated first. Null when none qualifies (only lost, won, cancelled or further
 * along), so the AR opens a new lead instead of landing on a deal it can't become a payment on.
 */
export function receiptDeal(
  deals: readonly { id: string; slug: string; updatedAt: Date }[],
): string | null {
  const rank = (slug: string) => (slug === "opportunity" ? 0 : slug === "leads" ? 1 : null);
  const [best] = deals
    .filter((deal) => rank(deal.slug) !== null)
    .sort((a, b) => rank(a.slug)! - rank(b.slug)! || b.updatedAt.getTime() - a.updatedAt.getTime());
  return best?.id ?? null;
}
