export type SellerSales = { key: string; name: string; sales: number; collected: number };

/** People shown by name; the rest are added up as Others, so the chart stays readable. */
const SHOWN = 12;

/**
 * Each person's sales and amount collected, most sales first (then most collected), the first
 * twelve by name and the rest as one Others row. People with nothing in the period are left out.
 */
export function sellerSales(
  rows: readonly { userId: string | null; sales: number; collected: string | null }[],
  names: readonly { id: string; firstName: string | null; lastName: string | null }[],
): SellerSales[] {
  const sorted = rows
    .map((row) => {
      const person = names.find((each) => each.id === row.userId);
      return {
        key: row.userId ?? "none",
        name: person
          ? [person.firstName, person.lastName].filter(Boolean).join(" ")
          : row.userId
            ? "Former user"
            : "No agent",
        sales: row.sales,
        collected: Number(row.collected ?? 0),
      };
    })
    .filter((row) => row.sales > 0 || row.collected > 0)
    .sort((a, b) => b.sales - a.sales || b.collected - a.collected || a.name.localeCompare(b.name));
  if (sorted.length <= SHOWN) return sorted;
  const rest = sorted.slice(SHOWN - 1);
  return [
    ...sorted.slice(0, SHOWN - 1),
    {
      key: "others",
      name: `Others (${rest.length})`,
      sales: rest.reduce((sum, row) => sum + row.sales, 0),
      collected: rest.reduce((sum, row) => sum + row.collected, 0),
    },
  ];
}
