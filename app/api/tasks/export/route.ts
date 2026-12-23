import { formatContactName } from "@/features/contacts/lib/helpers";
import { isTaskSortKey, listTasks } from "@/features/tasks/queries/task.queries";
import {
  TASK_STATUS_TONES,
  taskPriorityLabel,
  taskTypeLabel,
} from "@/features/tasks/lib/task-options";
import { limitNote } from "@/lib/http/csv";
import { xlsxResponse } from "@/lib/http/xlsx";
import { getAuthorizationContext } from "@/lib/permissions/authorization";
import { hasPermission } from "@/lib/permissions/policy";
import { manilaDate, manilaDateTime } from "@/lib/utils/manila-time";

// shortcut: one page of 10,000 tasks; the file ends with a note when cut off.
const EXPORT_LIMIT = 10_000;

/** The task list under the page's filters and sort; `mine=1` for My tasks. */
export async function GET(request: Request) {
  const context = await getAuthorizationContext();
  if (!context) return new Response("Authentication is required", { status: 401 });
  if (!hasPermission(context, "tasks.view")) return new Response("Forbidden", { status: 403 });

  const params = new URL(request.url).searchParams;
  const sort = params.get("sort") ?? undefined;
  const dir = params.get("dir");
  const data = await listTasks({
    page: 1,
    pageSize: EXPORT_LIMIT,
    search: params.get("search") || undefined,
    status: params.get("status") || undefined,
    priority: params.get("priority") || undefined,
    timing: params.get("timing") || undefined,
    sort: isTaskSortKey(sort) ? sort : undefined,
    dir: dir === "asc" || dir === "desc" ? dir : undefined,
    mine: params.get("mine") === "1",
  });

  // Rows keep the page's own sort, so the file reads like the list it came from.
  return xlsxResponse(
    [
      [
        "Task",
        "Contact",
        "Opportunity",
        "Property",
        "Type",
        "Status",
        "Priority",
        "Assigned to",
        "Due",
        "Description",
      ],
      ...data.rows.map((task) => [
        task.title,
        task.contactId
          ? formatContactName({
              firstName: task.contactFirstName ?? "",
              middleName: task.contactMiddleName,
              lastName: task.contactLastName ?? "",
            })
          : null,
        task.dealTitle,
        task.propertyTitle,
        taskTypeLabel(task.taskType),
        TASK_STATUS_TONES[task.status]?.label ?? task.status,
        taskPriorityLabel(task.priority),
        [task.assignedFirstName, task.assignedLastName].filter(Boolean).join(" "),
        // Manila time, as people read it.
        task.dueAt ? manilaDateTime(task.dueAt) : null,
        task.description,
      ]),
      ...limitNote(data.rows.length, EXPORT_LIMIT),
    ],
    `vra-tasks-${manilaDate()}.xlsx`,
  );
}
