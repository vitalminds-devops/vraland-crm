export const dealTabs = [
  { id: "overview", label: "Overview" },
  { id: "history", label: "History" },
  { id: "tasks", label: "Tasks" },
] as const;
export type DealTab = (typeof dealTabs)[number]["id"];

/** The `tab` search param, or Overview for anything else. */
export function parseDealTab(value: string | string[] | undefined): DealTab {
  return dealTabs.find((tab) => tab.id === value)?.id ?? "overview";
}

/** A tab's address; Overview has no param. */
export const dealTabHref = (dealId: string, tab: DealTab) =>
  `/deals/${dealId}${tab === "overview" ? "" : `?tab=${tab}`}`;

/** "First Last", or `null` when no one is named, so callers can fall back. */
export function personName(first: string | null, last: string | null): string | null {
  const name = `${first ?? ""} ${last ?? ""}`.trim();
  return name || null;
}

/** "in_progress" → "In progress". */
export const humanize = (value: string) =>
  value.replaceAll("_", " ").replace(/^./, (c) => c.toUpperCase());
