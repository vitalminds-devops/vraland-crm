import "server-only";

import {
  and,
  asc,
  eq,
  exists,
  gte,
  inArray,
  isNull,
  lt,
  lte,
  ne,
  notInArray,
  or,
} from "drizzle-orm";
import { db } from "@/db";
import {
  billScheduleRows,
  bills,
  calendarEventUsers,
  calendarEvents,
  deals,
  notificationReads,
  tasks,
} from "@/db/schema";
import { billPaid } from "@/features/billing/lib/deal-payment";
import { scheduleStatuses } from "@/features/billing/lib/payment-schedule";
import { leadNotArchived } from "@/features/deals/lib/lead-not-archived";
import { logError } from "@/lib/logger";
import { requireAuthorizationContext } from "@/lib/permissions/authorization";
import { canViewBilling, hasPermission, type AuthorizationContext } from "@/lib/permissions/policy";
import { dealScopeCondition } from "@/lib/permissions/scope";
import {
  manilaDate,
  manilaDateTimeLocal,
  manilaToday,
  startOfManilaDay,
} from "@/lib/utils/manila-time";
import { formatMoney } from "@/lib/utils/money";
import {
  MAX_NOTIFICATIONS,
  NOTICE_DAYS,
  addDays,
  notificationKey,
  shortDate,
  sortNotifications,
  type NotificationItem,
} from "../lib/notifications";

type Unread = Omit<NotificationItem, "read">;

/** Schedule payments due within the notice window, or overdue, and not yet covered by what was paid. */
async function duePayments(context: AuthorizationContext, today: string): Promise<Unread[]> {
  const until = addDays(today, NOTICE_DAYS);
  // Every row of each bill with something due soon: payments cover the earliest rows first.
  const rows = await db
    .select({
      billId: bills.id,
      dealId: deals.id,
      dealCode: deals.dealCode,
      dealTitle: deals.title,
      label: billScheduleRows.label,
      dueOn: billScheduleRows.dueOn,
      amount: billScheduleRows.amount,
      paid: billPaid(),
    })
    .from(billScheduleRows)
    .innerJoin(bills, eq(bills.id, billScheduleRows.billId))
    .innerJoin(deals, eq(deals.id, bills.dealId))
    .where(
      and(
        eq(bills.organizationId, context.organizationId),
        isNull(deals.deletedAt),
        notInArray(deals.status, ["lost", "cancelled"]),
        dealScopeCondition(context),
        leadNotArchived,
        exists(
          db
            .select({ id: billScheduleRows.id })
            .from(billScheduleRows)
            .where(and(eq(billScheduleRows.billId, bills.id), lte(billScheduleRows.dueOn, until))),
        ),
      ),
    )
    .orderBy(asc(bills.id), asc(billScheduleRows.position))
    .limit(1000);

  const byBill = new Map<string, typeof rows>();
  for (const row of rows) byBill.set(row.billId, [...(byBill.get(row.billId) ?? []), row]);
  return [...byBill.values()].flatMap((billRows) => {
    const statuses = scheduleStatuses(billRows, billRows[0].paid, today);
    return billRows.flatMap((row, index) =>
      statuses[index] === "paid" || row.dueOn > until
        ? []
        : [
            {
              key: notificationKey("payment", row.billId, row.dueOn),
              kind: "payment" as const,
              subject: row.dealTitle,
              lead: formatMoney(Number(row.amount)) ?? undefined,
              detail: `${row.label} · ${row.dealCode}`,
              href: `/billing/${row.dealId}`,
              on: row.dueOn,
            },
          ],
    );
  });
}

/** The user's own open tasks due within the notice window, or overdue. */
async function dueTasks(context: AuthorizationContext, now: Date): Promise<Unread[]> {
  const rows = await db
    .select({ id: tasks.id, title: tasks.title, dueAt: tasks.dueAt })
    .from(tasks)
    .where(
      and(
        eq(tasks.organizationId, context.organizationId),
        eq(tasks.assignedUserId, context.userId),
        notInArray(tasks.status, ["completed", "cancelled"]),
        isNull(tasks.deletedAt),
        lt(tasks.dueAt, startOfManilaDay(now, NOTICE_DAYS + 1)),
      ),
    )
    .orderBy(asc(tasks.dueAt))
    .limit(MAX_NOTIFICATIONS);
  return rows.map((row) => {
    const on = manilaDate(row.dueAt!);
    return {
      key: notificationKey("task", row.id, on),
      kind: "task" as const,
      subject: row.title,
      detail: `Task · due ${shortDate(on)} · assigned to you`,
      href: "/tasks/my-tasks",
      on,
      time: manilaDateTimeLocal(row.dueAt!).slice(11, 16),
    };
  });
}

/** Events the user made or is invited to (and hasn't declined) starting within the notice window. */
async function upcomingEvents(context: AuthorizationContext, now: Date): Promise<Unread[]> {
  const rows = await db
    .select({
      id: calendarEvents.id,
      title: calendarEvents.title,
      startAt: calendarEvents.startAt,
      allDay: calendarEvents.allDay,
    })
    .from(calendarEvents)
    .where(
      and(
        eq(calendarEvents.organizationId, context.organizationId),
        isNull(calendarEvents.archivedAt),
        gte(calendarEvents.startAt, startOfManilaDay(now)),
        lt(calendarEvents.startAt, startOfManilaDay(now, NOTICE_DAYS + 1)),
        or(
          eq(calendarEvents.createdBy, context.userId),
          exists(
            db
              .select({ id: calendarEventUsers.eventId })
              .from(calendarEventUsers)
              .where(
                and(
                  eq(calendarEventUsers.eventId, calendarEvents.id),
                  eq(calendarEventUsers.userId, context.userId),
                  ne(calendarEventUsers.attendeeStatus, "declined"),
                ),
              ),
          ),
        ),
      ),
    )
    .orderBy(asc(calendarEvents.startAt))
    .limit(MAX_NOTIFICATIONS);
  return rows.map((row) => {
    const on = manilaDate(row.startAt);
    return {
      key: notificationKey("event", row.id, on),
      kind: "event" as const,
      subject: row.title,
      detail: `Event · ${shortDate(on)}`,
      href: `/calendar?date=${on}`,
      on,
      time: row.allDay ? undefined : manilaDateTimeLocal(row.startAt).slice(11, 16),
    };
  });
}

/** The signed-in user's notifications: payments, tasks and events due soon, each marked read or not. */
export async function getNotifications(): Promise<NotificationItem[]> {
  const context = await requireAuthorizationContext();
  // Every page's header shows the bell, so a failure here empties it instead of breaking the page.
  try {
    return await readNotifications(context);
  } catch (error) {
    logError("Notifications read failed", error, { operation: "notifications_list" });
    return [];
  }
}

async function readNotifications(context: AuthorizationContext): Promise<NotificationItem[]> {
  const now = new Date();
  const today = manilaToday();
  const lists = await Promise.all([
    canViewBilling(context) ? duePayments(context, today) : [],
    hasPermission(context, "tasks.view") ? dueTasks(context, now) : [],
    hasPermission(context, "calendar.view") ? upcomingEvents(context, now) : [],
  ]);
  const items = sortNotifications(lists.flat()).slice(0, MAX_NOTIFICATIONS);
  if (!items.length) return [];
  const read = await db
    .select({ key: notificationReads.itemKey })
    .from(notificationReads)
    .where(
      and(
        eq(notificationReads.userId, context.userId),
        inArray(
          notificationReads.itemKey,
          items.map((item) => item.key),
        ),
      ),
    );
  const readKeys = new Set(read.map((row) => row.key));
  return items.map((item) => ({ ...item, read: readKeys.has(item.key) }));
}
