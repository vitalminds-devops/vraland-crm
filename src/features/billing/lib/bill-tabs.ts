import { signedCtsType } from "./document-types";
import { scheduleStatuses, type ScheduleRow } from "./payment-schedule";

export const billTabs = [
  { id: "overview", label: "Overview" },
  { id: "bill", label: "Bill" },
  { id: "schedule", label: "Schedule" },
  { id: "payments", label: "Payments" },
  { id: "documents", label: "Documents" },
  { id: "history", label: "History" },
] as const;
export type BillTab = (typeof billTabs)[number]["id"];

/** The `tab` search param, or Overview for anything else. */
export function parseBillTab(value: string | string[] | undefined): BillTab {
  return billTabs.find((tab) => tab.id === value)?.id ?? "overview";
}

/** A tab's address; Overview has no param. */
export const billTabHref = (dealId: string, tab: BillTab) =>
  `/billing/${dealId}${tab === "overview" ? "" : `?tab=${tab}`}`;

/** The earliest schedule row not yet paid in full, over every unit and parking slot. */
export function nextDue(
  sections: readonly {
    id: string;
    label: string;
    paid: string;
    schedule: readonly ScheduleRow[];
  }[],
  today: string,
) {
  let next: { id: string; label: string; dueOn: string; amount: string } | null = null;
  for (const section of sections) {
    const statuses = scheduleStatuses(section.schedule, section.paid, today);
    const row = section.schedule[statuses.findIndex((status) => status !== "paid")];
    if (row && (!next || row.dueOn < next.dueOn))
      next = { id: section.id, label: section.label, dueOn: row.dueOn, amount: row.amount };
  }
  return next;
}

/** "12 days overdue", "Due today" or "Due in 3 days", from two `yyyy-MM-dd` dates. */
export function dueIn(dueOn: string, today: string) {
  const days = Math.round((Date.parse(dueOn) - Date.parse(today)) / 86_400_000);
  const plural = (count: number) => `${count} day${count === 1 ? "" : "s"}`;
  if (days < 0) return { label: `${plural(-days)} overdue`, overdue: true };
  return { label: days ? `Due in ${plural(days)}` : "Due today", overdue: false };
}

/**
 * The contact's required documents and one signed CTS per bill line, as one list. The contact's
 * own Contract to sell requirement is left out: the bill asks for it per line.
 */
export function requirementItems(
  requirements: readonly {
    id: string;
    documentType: string;
    label: string;
    documentId: string | null;
  }[],
  ctsLines: readonly { id: string; label: string; documentId: string | null }[],
) {
  return [
    ...requirements
      .filter((item) => item.documentType !== signedCtsType)
      .map((item) => ({
        id: item.id,
        label: item.label,
        documentId: item.documentId,
        line: false,
      })),
    ...ctsLines.map((line) => ({
      id: line.id,
      label: `Contract to sell · ${line.label}`,
      documentId: line.documentId,
      line: true,
    })),
  ];
}
