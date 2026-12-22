export const contactTabs = [
  { id: "details", label: "Details" },
  { id: "interest", label: "Property interest" },
  { id: "documents", label: "Documents" },
  { id: "notes", label: "Notes" },
] as const;
export type ContactTab = (typeof contactTabs)[number]["id"];

/** The `tab` search param, or Details for anything else. */
export function parseContactTab(value: string | string[] | undefined): ContactTab {
  return contactTabs.find((tab) => tab.id === value)?.id ?? "details";
}

/** A tab's address; Details has no param. */
export const contactTabHref = (contactId: string, tab: ContactTab) =>
  `/contacts/${contactId}${tab === "details" ? "" : `?tab=${tab}`}`;
