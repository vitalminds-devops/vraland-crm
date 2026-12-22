export type RoleSalesRow = {
  role: string;
  /** How many team leads with this role sold or collected in the period. */
  people: number;
  sales: number;
  collected: number;
};

/**
 * One row per team lead role (Broker, Network Partner IH, ...): sales won and amount collected,
 * most collected first. Opportunities without a team lead are grouped as "No team lead".
 */
export function roleSales(
  won: readonly { userId: string | null; sales: number }[],
  collected: readonly { userId: string | null; collected: string | null }[],
  /** Each lead with the one role they count under (their selling role). */
  people: readonly { id: string; role: string | null }[],
): RoleSalesRow[] {
  const rows = new Map<string, RoleSalesRow & { ids: Set<string> }>();
  const row = (userId: string | null) => {
    const role = userId
      ? (people.find((each) => each.id === userId)?.role ?? "No role")
      : "No team lead";
    let found = rows.get(role);
    if (!found) {
      found = { role, people: 0, sales: 0, collected: 0, ids: new Set() };
      rows.set(role, found);
    }
    if (userId) found.ids.add(userId);
    return found;
  };
  for (const each of won) row(each.userId).sales += each.sales;
  for (const each of collected) row(each.userId).collected += Number(each.collected ?? 0);
  return [...rows.values()]
    .map(({ ids, ...each }) => ({ ...each, people: ids.size }))
    .sort((a, b) => b.collected - a.collected || b.sales - a.sales || a.role.localeCompare(b.role));
}
