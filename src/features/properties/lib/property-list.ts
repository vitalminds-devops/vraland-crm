/**
 * The properties list's columns, shared by its header and each row (wide screens only). The last
 * column is fixed, so the header, whose last cell is empty, lines up with the rows' buttons.
 */
export const PROPERTY_LIST_GRID =
  "lg:grid lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1.2fr)_minmax(0,0.8fr)_minmax(0,1.4fr)_11.5rem] lg:items-center lg:gap-x-5";

/** The status's text colour: blue when for sale, orange while held, green once sold or rented. */
export function propertyStatusTone(status: string): string {
  if (status === "active") return "text-brand-4 dark:text-sky-400";
  if (status === "reserved" || status === "pending" || status === "under_contract")
    return "text-orange-600 dark:text-orange-400";
  if (status === "sold" || status === "rented") return "text-emerald-600 dark:text-emerald-400";
  return "text-muted-foreground";
}
