import "server-only";

import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { auditLogs, documents, payments, users } from "@/db/schema";
import { AuthorizationError, requireAuthorizationContext } from "@/lib/permissions/authorization";
import { canViewBilling } from "@/lib/permissions/policy";
import { manilaDateTime } from "@/lib/utils/manila-time";
import {
  auditEntityLabel,
  auditRecordName,
  auditChangeLines,
} from "@/features/settings/lib/audit-labels";

// shortcut: the latest 200 changes; page through them if a bill ever has more.
const HISTORY_LIMIT = 200;

/**
 * Who changed what on one opportunity's bill, newest first: the bill and its schedule, its
 * payments (removed ones too), its files and the opportunity itself (units, stage). The bill page
 * checks the opportunity's access before calling this.
 */
export async function listBillHistory(input: { dealId: string; billId: string | null }) {
  const context = await requireAuthorizationContext();
  if (!canViewBilling(context)) throw new AuthorizationError();
  const [paymentRows, documentRows] = await Promise.all([
    input.billId
      ? db
          .select({ id: payments.id })
          .from(payments)
          .where(
            and(
              eq(payments.billId, input.billId),
              eq(payments.organizationId, context.organizationId),
            ),
          )
      : [],
    db
      .select({ id: documents.id })
      .from(documents)
      .where(
        and(
          eq(documents.dealId, input.dealId),
          eq(documents.organizationId, context.organizationId),
        ),
      ),
  ]);
  const ids = [
    input.dealId,
    ...(input.billId ? [input.billId] : []),
    ...paymentRows.map((row) => row.id),
    ...documentRows.map((row) => row.id),
  ];
  const rows = await db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      entityType: auditLogs.entityType,
      oldValues: auditLogs.oldValues,
      newValues: auditLogs.newValues,
      occurredAt: auditLogs.occurredAt,
      actorName: sql<
        string | null
      >`nullif(trim(concat_ws(' ', ${users.firstName}, ${users.lastName})), '')`,
    })
    .from(auditLogs)
    .leftJoin(users, eq(users.id, auditLogs.actorUserId))
    .where(
      and(eq(auditLogs.organizationId, context.organizationId), inArray(auditLogs.entityId, ids)),
    )
    .orderBy(desc(auditLogs.occurredAt), desc(auditLogs.id))
    .limit(HISTORY_LIMIT);
  return rows.map((row) => ({
    id: row.id,
    action: row.action,
    what: auditEntityLabel(row.entityType),
    name: auditRecordName(row.oldValues, row.newValues),
    changed: auditChangeLines(row.oldValues, row.newValues, (iso) => manilaDateTime(new Date(iso))),
    at: row.occurredAt,
    by: row.actorName ?? "System",
  }));
}
