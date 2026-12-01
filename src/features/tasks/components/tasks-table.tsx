"use client";

import {
  Bell,
  Briefcase,
  Building2,
  CalendarClock,
  ListChecks,
  User,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ComponentProps, ReactNode } from "react";

import { EmptyState } from "@/components/ui/empty-state";
import { ListCard, type ListCardTone } from "@/components/common/list-card";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { TablePagination } from "@/components/ui/table-pagination";
import { formatContactName } from "@/features/contacts";
import { cn } from "@/lib/utils/cn";
import { manilaDateTime, manilaDaysBetween } from "@/lib/utils/manila-time";
import { formatDate } from "@/features/contacts/lib/helpers";

import { TaskBadge } from "./task-badge";
import { TaskForm } from "./task-form";
import { TaskStatus } from "./task-status";
import {
  TASK_PRIORITY_TONES,
  TASK_STATUS_TONES,
  TASK_TYPE_ICONS,
  taskTypeLabel,
  titleCase,
  type TaskTone,
} from "../lib/task-options";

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

/** The orders the Sort menu offers; the query owns what each key means. */
const sortOptions = [
  { value: "", label: "Open first, by due date" },
  { value: "due:asc", label: "Due soonest" },
  { value: "due:desc", label: "Due latest" },
  { value: "priority:asc", label: "Most urgent first" },
  { value: "task:asc", label: "Task A–Z" },
  { value: "assignee:asc", label: "Assignee A–Z" },
  { value: "status:asc", label: "Status" },
] as const;

/** Statuses that no longer need action; they recede in the list. */
const CLOSED = ["completed", "cancelled"];

function dueMeta(dueAt: Date | null, closed: boolean) {
  if (!dueAt) return { label: "No due date", tone: "text-muted-foreground", overdue: false };
  const days = manilaDaysBetween(dueAt);
  if (closed)
    return {
      label: formatDate(dueAt),
      tone: "text-muted-foreground",
      overdue: false,
    };
  if (days < 0)
    return {
      label: days === -1 ? "Overdue by 1 day" : `Overdue by ${-days} days`,
      tone: "text-destructive",
      overdue: true,
    };
  if (days === 0)
    return {
      label: "Due today",
      tone: "text-brand-3",
      overdue: false,
    };
  if (days === 1) return { label: "Due tomorrow", tone: "text-foreground", overdue: false };
  return { label: `Due in ${days} days`, tone: "text-foreground", overdue: false };
}

/** A linked record, as a muted inline link rather than a second bordered chip. */
function RecordLink({
  href,
  icon: Icon,
  children,
}: {
  href: string;
  icon: LucideIcon;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className="inline-flex min-w-0 items-center gap-1 rounded-sm transition-colors hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
    >
      <Icon aria-hidden="true" className="size-3 shrink-0" />
      <span className="truncate">{children}</span>
    </Link>
  );
}

/** The tile's colour: closed tasks recede, overdue ones stand out, the rest in the brand colour. */
function tileTone(closed: boolean, overdue: boolean, dueToday: boolean): ListCardTone {
  if (closed) return "gray";
  if (overdue) return "red";
  return dueToday ? "blue" : "purple";
}

export function TasksTable({
  rows,
  page,
  pages,
  pageSize,
  sort,
  dir,
  canUpdate,
  canDelete = false,
  options,
  hasActiveFilters = false,
  emptyAction,
}: {
  rows: TaskRow[];
  page: number;
  pages: number;
  pageSize: number;
  sort?: string;
  dir?: string;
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

  const changeSort = (value: string) =>
    push((params) => {
      params.set("page", "1");
      const [nextSort, nextDir] = value.split(":");
      if (nextSort) {
        params.set("sort", nextSort);
        params.set("dir", nextDir ?? "asc");
      } else {
        params.delete("sort");
        params.delete("dir");
      }
    });

  const goToPage = (next: number) =>
    push((params) => params.set("page", String(Math.min(Math.max(1, next), pages))));

  const changePageSize = (size: number) =>
    push((params) => {
      params.set("pageSize", String(size));
      params.set("page", "1");
    });

  if (!rows.length)
    return (
      <EmptyState
        icon={ListChecks}
        title={hasActiveFilters ? "No tasks match" : "No tasks yet"}
        description={hasActiveFilters ? "Try other filters." : "Follow-ups you add show up here."}
        action={emptyAction}
      />
    );

  const currentSort = sort ? `${sort}:${dir === "desc" ? "desc" : "asc"}` : "";

  return (
    <>
      <div className="flex justify-end px-3 pt-3">
        <NativeSelect
          aria-label="Sort tasks"
          value={sortOptions.some((option) => option.value === currentSort) ? currentSort : ""}
          onChange={(event) => changeSort(event.target.value)}
          className="h-8 bg-card pr-8 text-[13px] shadow-none"
          wrapperClassName="w-48 shrink-0"
        >
          {sortOptions.map((option) => (
            <NativeSelectOption key={option.value} value={option.value}>
              {option.label}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <ul aria-label="Tasks" className="space-y-3 p-3">
        {rows.map((row) => {
          const closed = CLOSED.includes(row.status);
          const status = TASK_STATUS_TONES[row.status] ?? {
            label: titleCase(row.status),
            tone: "muted" as TaskTone,
          };
          const due = dueMeta(row.dueAt, closed);
          const dueToday = !closed && row.dueAt !== null && manilaDaysBetween(row.dueAt) === 0;
          const assignee = row.assignedFirstName
            ? `${row.assignedFirstName} ${row.assignedLastName ?? ""}`.trim()
            : null;
          const creator =
            [row.creatorFirstName, row.creatorLastName].filter(Boolean).join(" ") || "Unknown user";
          return (
            <ListCard
              key={row.id}
              icon={TASK_TYPE_ICONS[row.taskType] ?? ListChecks}
              tone={tileTone(closed, due.overdue, dueToday)}
              title={
                <span
                  className={cn("line-clamp-2", closed && "text-muted-foreground")}
                  title={row.title}
                >
                  {row.title}
                </span>
              }
              badge={
                <TaskBadge tone={TASK_PRIORITY_TONES[row.priority] ?? "muted"}>
                  {titleCase(row.priority)}
                </TaskBadge>
              }
              meta={[
                taskTypeLabel(row.taskType),
                <span
                  key="due"
                  className={cn("inline-flex items-center gap-1 font-medium", due.tone)}
                >
                  <CalendarClock aria-hidden="true" className="size-3.5 shrink-0" />
                  {due.label}
                  {row.dueAt && !closed && (
                    <span className="font-normal text-muted-foreground tabular-nums">
                      · {formatDate(row.dueAt)}
                    </span>
                  )}
                </span>,
                row.reminderAt && (
                  <span key="reminder" className="inline-flex items-center gap-1">
                    <Bell aria-hidden="true" className="size-3 shrink-0" />
                    {manilaDateTime(row.reminderAt)}
                  </span>
                ),
                `Assignee: ${assignee ?? "Unassigned"}`,
                `Created by: ${creator}`,
                row.contactId && (
                  <RecordLink key="contact" href={`/contacts/${row.contactId}`} icon={User}>
                    {formatContactName({
                      firstName: row.contactFirstName,
                      middleName: row.contactMiddleName,
                      lastName: row.contactLastName,
                    })}
                  </RecordLink>
                ),
                row.propertyId && (
                  <RecordLink
                    key="property"
                    href={`/properties/${row.propertyId}`}
                    icon={Building2}
                  >
                    {row.propertyTitle}
                  </RecordLink>
                ),
                row.dealId && (
                  <RecordLink key="deal" href={`/deals/${row.dealId}`} icon={Briefcase}>
                    {row.dealTitle}
                  </RecordLink>
                ),
                !row.contactId && !row.propertyId && !row.dealId && row.description && (
                  <span key="description" className="max-w-full truncate" title={row.description}>
                    {row.description}
                  </span>
                ),
              ]}
              actions={
                <>
                  {canUpdate ? (
                    <TaskStatus id={row.id} status={row.status} />
                  ) : (
                    <TaskBadge tone={status.tone}>{status.label}</TaskBadge>
                  )}
                  {editable && <TaskForm task={row} options={options} canDelete={canDelete} />}
                </>
              }
            />
          );
        })}
      </ul>

      <TablePagination
        page={page}
        pages={pages}
        pageSize={pageSize}
        onPageChange={goToPage}
        onPageSizeChange={changePageSize}
      />
    </>
  );
}
