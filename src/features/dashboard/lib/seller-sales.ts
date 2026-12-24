export type SellerSales = {
  key: string;
  name: string;
  /** Won plus reserved. */
  sales: number;
  won: number;
  reserved: number;
  /** What the bills of those sales total. */
  expected: number;
  collected: number;
};

/** People shown by name; the rest are added up as Others, so the chart stays readable. */
const SHOWN = 12;

type SaleRow = { userId: string | null; won: number; reserved: number; expected: string | null };
type CollectedRow = { userId: string | null; collected: string | null };

/**
 * Each person's sales (won and reserved), expected and collected, most sales first (then most
 * collected), the first twelve by name and the rest as one Others row. People with nothing in
 * the period are left out.
 */
export function sellerSales(
  saleRows: readonly SaleRow[],
  collectedRows: readonly CollectedRow[],
  names: readonly { id: string; firstName: string | null; lastName: string | null }[],
): SellerSales[] {
  const keys = [...new Set([...saleRows, ...collectedRows].map((row) => row.userId))];
  const sorted = keys
    .map((userId) => {
      const sale = saleRows.find((row) => row.userId === userId);
      const person = names.find((each) => each.id === userId);
      const won = sale?.won ?? 0;
      const reserved = sale?.reserved ?? 0;
      return {
        key: userId ?? "none",
        name: person
          ? [person.firstName, person.lastName].filter(Boolean).join(" ")
          : userId
            ? "Former user"
            : "No agent",
        sales: won + reserved,
        won,
        reserved,
        expected: Number(sale?.expected ?? 0),
        collected: Number(collectedRows.find((row) => row.userId === userId)?.collected ?? 0),
      };
    })
    .filter((row) => row.sales > 0 || row.collected > 0)
    .sort((a, b) => b.sales - a.sales || b.collected - a.collected || a.name.localeCompare(b.name));
  if (sorted.length <= SHOWN) return sorted;
  const rest = sorted.slice(SHOWN - 1);
  const total = (field: "sales" | "won" | "reserved" | "expected" | "collected") =>
    rest.reduce((sum, row) => sum + row[field], 0);
  return [
    ...sorted.slice(0, SHOWN - 1),
    {
      key: "others",
      name: `Others (${rest.length})`,
      sales: total("sales"),
      won: total("won"),
      reserved: total("reserved"),
      expected: total("expected"),
      collected: total("collected"),
    },
  ];
}
