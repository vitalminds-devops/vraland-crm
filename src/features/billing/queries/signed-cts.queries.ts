import "server-only";

import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { dealContacts, deals } from "@/db/schema";
import {
  AuthorizationError,
  canAccessResource,
  requireAuthorizationContext,
} from "@/lib/permissions/authorization";
import { canViewBilling } from "@/lib/permissions/policy";
import { signedCtsLines } from "../lib/signed-cts";

/** Each bill line with its signed CTS, for the bill's Documents panel. */
export async function getSignedCtsLines(dealId: string) {
  const context = await requireAuthorizationContext();
  if (!canViewBilling(context)) throw new AuthorizationError();
  if (!(await canAccessResource(context, { type: "deal", id: dealId }))) return [];
  return signedCtsLines(db, context.organizationId, dealId);
}

/** The bill lines of every opportunity the contact is on, each with its signed CTS. */
export async function getContactCtsLines(contactId: string) {
  const context = await requireAuthorizationContext();
  if (!canViewBilling(context)) return [];
  const linked = await db
    .select({ dealId: dealContacts.dealId })
    .from(dealContacts)
    .innerJoin(deals, eq(deals.id, dealContacts.dealId))
    .where(
      and(
        eq(dealContacts.contactId, contactId),
        eq(deals.organizationId, context.organizationId),
        isNull(deals.deletedAt),
      ),
    )
    .limit(20);
  const perDeal = await Promise.all(
    linked.map(async ({ dealId }) =>
      (await canAccessResource(context, { type: "deal", id: dealId }))
        ? (await signedCtsLines(db, context.organizationId, dealId)).map((line) => ({
            ...line,
            dealId,
          }))
        : [],
    ),
  );
  return perDeal.flat();
}
