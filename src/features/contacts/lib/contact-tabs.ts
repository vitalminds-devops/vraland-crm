export const contactTabs = [
  { id: "overview", label: "Overview" },
  { id: "details", label: "Details" },
  { id: "interest", label: "Property interest" },
  { id: "documents", label: "Documents" },
  { id: "notes", label: "Notes" },
] as const;
export type ContactTab = (typeof contactTabs)[number]["id"];

/** The `tab` search param, or Overview for anything else. */
export function parseContactTab(value: string | string[] | undefined): ContactTab {
  return contactTabs.find((tab) => tab.id === value)?.id ?? "overview";
}

/** A tab's address; Overview has no param. */
export const contactTabHref = (contactId: string, tab: ContactTab) =>
  `/contacts/${contactId}${tab === "overview" ? "" : `?tab=${tab}`}`;
