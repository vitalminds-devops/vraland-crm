import "server-only";

import { desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { dealCommissions, deals, users } from "@/db/schema";
import { requirePermission } from "@/lib/permissions/authorization";

/** Commissions earned on won opportunities, newest first. */
export async function listEarnedCommissions(limit: number) {
  const context = await requirePermission("settings.commissions");
  return db
    .select({
      wonOn: deals.actualCloseDate,
      dealCode: deals.dealCode,
      dealTitle: deals.title,
      firstName: users.firstName,
      lastName: users.lastName,
      roleName: dealCommissions.roleName,
      rate: dealCommissions.rate,
      baseAmount: dealCommissions.baseAmount,
      amount: dealCommissions.amount,
    })
    .from(dealCommissions)
    .innerJoin(deals, eq(deals.id, dealCommissions.dealId))
    .innerJoin(users, eq(users.id, dealCommissions.userId))
    .where(eq(dealCommissions.organizationId, context.organizationId))
    .orderBy(desc(dealCommissions.createdAt))
    .limit(limit);
}
