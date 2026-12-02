"use client";

import { Bell, Briefcase, Building2, ListChecks, User, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ComponentProps, ReactNode } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { TablePagination } from "@/components/ui/table-pagination";
import { formatContactName } from "@/features/contacts";
import { cn } from "@/lib/utils/cn";
import { manilaDateTime, manilaDaysBetween } from "@/lib/utils/manila-time";
import { formatDate } from "@/features/contacts/lib/helpers";

import { TaskBadge } from "./task-badge";
import { TaskForm } from "./task-form";
import { TaskStatus } from "./task-status";
import { TASK_STATUS_TONES, taskTypeLabel, titleCase, type TaskTone } from "../lib/task-options";

export type TaskRow = {
  id: string;
  title: string;
  description: string | null;
  taskType: string;
  priority: string;
  status: string;
  dueAt: Date | null;
  reminderAt: Date | null;
  assignedUserId: string | null;
  assignedFirstName: string | null;
  assignedLastName: string | null;
  creatorFirstName: string | null;
  creatorLastName: string | null;
  contactId: string | null;
  contactFirstName: string | null;
  contactMiddleName: string | null;
  contactLastName: string | null;
  propertyId: string | null;
  propertyTitle: string | null;
  dealId: string | null;
  dealTitle: string | null;
};

/** Statuses that no longer need action; they recede in the list. */
const CLOSED = ["completed", "cancelled"];

/** Task, type, priority, due, assignee, then status and edit; one grid so every row lines up. */
const tableGrid =
  "md:grid md:grid-cols-[minmax(0,2.6fr)_minmax(0,0.8fr)_minmax(0,0.9fr)_minmax(0,1.1fr)_minmax(0,1fr)_auto] md:gap-x-6";
/** A header or row that takes its columns from the table grid. */
const subgridRow = "md:col-span-full md:grid md:grid-cols-subgrid";

function dueMeta(dueAt: Date | null, closed: boolean) {
  if (!dueAt) return { label: "No due date", tone: "text-muted-foreground" };
  const days = manilaDaysBetween(dueAt);
  if (closed) return { label: null, tone: "text-muted-foreground" };
  if (days < 0)
    return {
      label: days === -1 ? "1 day overdue" : `${-days} days overdue`,
      tone: "text-destructive",
    };
  if (days === 0) return { label: "Today", tone: "text-brand-3" };
  if (days === 1) return { label: "Tomorrow", tone: "text-foreground" };
  return { label: `In ${days} days`, tone: "text-foreground" };
}

/** How many of the three signal bars a priority fills; urgent also turns them red. */
const PRIORITY_LEVEL: Record<string, number> = { low: 1, medium: 2, high: 3, urgent: 3 };

function PriorityBars({ priority }: { priority: string }) {
  const level = PRIORITY_LEVEL[priority] ?? 0;
  const fill = priority === "urgent" ? "bg-destructive" : "bg-foreground/80";
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span aria-hidden="true" className="flex h-3.5 items-end gap-0.5">
        {[0, 1, 2].map((bar) => (
          <span
            key={bar}
            className={cn("w-1 rounded-[1px]", bar < level ? fill : "bg-muted-foreground/30")}
            style={{ height: `${(bar + 2) * 25}%` }}
          />
        ))}
      </span>
      {titleCase(priority)}
    </span>
  );
}

/** A linked record, as a muted inline link rather than a second bordered chip. */
function RecordLink({
  href,
  icon: Icon,
  children,
}: {
  href: string;
  icon?: LucideIcon;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      className="inline-flex min-w-0 items-center gap-1 rounded-sm underline decoration-muted-foreground/40 underline-offset-4 transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      {Icon && <Icon aria-hidden="true" className="size-3 shrink-0" />}
      <span className="truncate">{children}</span>
    </Link>
  );
}

export function TasksTable({
  rows,
  page,
  pages,
  total,
  pageSize,
  canUpdate,
  canDelete = false,
  options,
  hasActiveFilters = false,
  emptyAction,
}: {
  rows: TaskRow[];
  page: number;
  pages: number;
  total: number;
  pageSize: number;
  canUpdate: boolean;
  canDelete?: boolean;
  /** Record choices for the edit dialog; rows get an edit button only when given. */
  options?: ComponentProps<typeof TaskForm>["options"];
  /** Swaps the empty state's copy for the "nothing matched" case. */
  hasActiveFilters?: boolean;
  /** The way out of an empty list: create the first task, or clear the filters. */
  emptyAction?: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const editable = canUpdate && options !== undefined;

  const push = (mutate: (params: URLSearchParams) => void) => {
    const params = new URLSearchParams(window.location.search);
    mutate(params);
    router.push(`${pathname}?${params.toString()}`, { scroll: false });
  };

  const goToPage = (next: number) =>
    push((params) => params.set("page", String(Math.min(Math.max(1, next), pages))));

  const changePageSize = (size: number) =>
    push((params) => {
      params.set("pageSize", String(size));
      params.set("page", "1");
    });

  if (!rows.length)
    return (
      <div className="rounded-xl border border-border/60 bg-card">
        <EmptyState
          icon={ListChecks}
          title={hasActiveFilters ? "No tasks match" : "No tasks yet"}
          description={hasActiveFilters ? "Try other filters." : "Follow-ups you add show up here."}
          action={emptyAction}
        />
      </div>
    );

  return (
    <>
      <div className={cn("overflow-hidden rounded-xl border border-border bg-card", tableGrid)}>
        <div
          aria-hidden="true"
          className={cn(
            "hidden border-b border-border bg-muted/30 px-5 py-2.5 text-[12.5px] font-medium text-muted-foreground",
            subgridRow,
          )}
        >
          <span>Task</span>
          <span>Type</span>
          <span>Priority</span>
          <span>Due</span>
          <span>Assignee</span>
          <span>Status</span>
        </div>
        <ul aria-label="Tasks" className={cn("divide-y divide-border", subgridRow)}>
          {rows.map((row) => {
            const closed = CLOSED.includes(row.status);
            const status = TASK_STATUS_TONES[row.status] ?? {
              label: titleCase(row.status),
              tone: "muted" as TaskTone,
            };
            const due = dueMeta(row.dueAt, closed);
            const assignee = row.assignedFirstName
              ? `${row.assignedFirstName} ${row.assignedLastName ?? ""}`.trim()
              : "Unassigned";
            const creator =
              [row.creatorFirstName, row.creatorLastName].filter(Boolean).join(" ") ||
              "Unknown user";
            return (
              <li
                key={row.id}
                className={cn(
                  "flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 text-[13px] transition-colors hover:bg-muted/30 md:px-5",
                  subgridRow,
                )}
              >
                <div className="min-w-0 basis-full md:basis-auto">
                  <p className="min-w-0 break-words">
                    <span
                      className={cn("text-sm font-semibold", closed && "text-muted-foreground")}
                    >
                      {row.title}
                    </span>
                    {row.contactId && (
                      <span className="text-muted-foreground">
                        {" — "}
                        <RecordLink href={`/contacts/${row.contactId}`}>
                          {formatContactName({
                            firstName: row.contactFirstName,
                            middleName: row.contactMiddleName,
                            lastName: row.contactLastName,
                          })}
                        </RecordLink>
                      </span>
                    )}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    {row.propertyId && (
                      <RecordLink href={`/properties/${row.propertyId}`} icon={Building2}>
                        {row.propertyTitle}
                      </RecordLink>
                    )}
                    {row.dealId && (
                      <RecordLink href={`/deals/${row.dealId}`} icon={Briefcase}>
                        {row.dealTitle}
                      </RecordLink>
                    )}
                    {!row.contactId && !row.propertyId && !row.dealId && row.description && (
                      <span className="max-w-full truncate" title={row.description}>
                        {row.description}
                      </span>
                    )}
                    {row.reminderAt && (
                      <span className="inline-flex items-center gap-1">
                        <Bell aria-hidden="true" className="size-3 shrink-0" />
                        {manilaDateTime(row.reminderAt)}
                      </span>
                    )}
                    <span>Created by: {creator}</span>
                  </p>
                </div>
                <span className="text-muted-foreground">{taskTypeLabel(row.taskType)}</span>
                <PriorityBars priority={row.priority} />
                <span className="flex items-baseline gap-x-1.5 tabular-nums md:block">
                  {row.dueAt && (
                    <span className={cn("block font-medium", closed && "text-muted-foreground")}>
                      {formatDate(row.dueAt)}
                    </span>
                  )}
                  {due.label && <span className={cn("block text-xs", due.tone)}>{due.label}</span>}
                </span>
                <span className="inline-flex min-w-0 items-center gap-1">
                  <User
                    aria-hidden="true"
                    className="size-3.5 shrink-0 text-muted-foreground md:hidden"
                  />
                  <span className="sr-only">Assignee: </span>
                  <span className="truncate">{assignee}</span>
                </span>
                <div className="ml-auto flex items-center gap-3 md:ml-0">
                  {canUpdate ? (
                    <div className="w-32">
                      <TaskStatus id={row.id} status={row.status} />
                    </div>
                  ) : (
                    <TaskBadge tone={status.tone}>{status.label}</TaskBadge>
                  )}
                  {editable && <TaskForm task={row} options={options} canDelete={canDelete} />}
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      <TablePagination
        total={total}
        page={page}
        pages={pages}
        pageSize={pageSize}
        onPageChange={goToPage}
        onPageSizeChange={changePageSize}
      />
    </>
  );
}
