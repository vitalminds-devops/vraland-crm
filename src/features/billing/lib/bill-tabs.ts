import { signedCtsType } from "./document-types";
import { scheduleStatuses, type ScheduleRow } from "./payment-schedule";

export const billTabs = [
  { id: "overview", label: "Overview" },
  { id: "bill", label: "Bill" },
  { id: "schedule", label: "Schedule" },
  { id: "payments", label: "Payments" },
  { id: "documents", label: "Documents" },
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
  sections: readonly { label: string; paid: string; schedule: readonly ScheduleRow[] }[],
  today: string,
) {
  let next: { label: string; dueOn: string; amount: string; overdue: boolean } | null = null;
  for (const section of sections) {
    const statuses = scheduleStatuses(section.schedule, section.paid, today);
    const index = statuses.findIndex((status) => status !== "paid");
    const row = section.schedule[index];
    if (row && (!next || row.dueOn < next.dueOn))
      next = {
        label: section.label,
        dueOn: row.dueOn,
        amount: row.amount,
        overdue: statuses[index] === "overdue",
      };
  }
  return next;
}

/** What is left to do on the bill, each item pointing at the tab that does it. */
export function billToDo(input: {
  canCreateBill: boolean;
  waitingReceipts: number;
  requirements: readonly {
    id: string;
    documentType: string;
    label: string;
    documentId: string | null;
  }[];
  ctsLines: readonly { id: string; label: string; documentId: string | null }[];
}): { key: string; label: string; tab: BillTab }[] {
  return [
    ...(input.canCreateBill
      ? [{ key: "bill", label: "Create the bill", tab: "bill" as const }]
      : []),
    ...(input.waitingReceipts
      ? [
          {
            key: "ars",
            label: `Record ${input.waitingReceipts} waiting AR${input.waitingReceipts > 1 ? "s" : ""}`,
            tab: "payments" as const,
          },
        ]
      : []),
    ...input.requirements
      .filter((item) => !item.documentId && item.documentType !== signedCtsType)
      .map((item) => ({ key: item.id, label: item.label, tab: "documents" as const })),
    ...input.ctsLines
      .filter((line) => !line.documentId)
      .map((line) => ({
        key: line.id,
        label: `Signed CTS · ${line.label}`,
        tab: "documents" as const,
      })),
  ];
}
