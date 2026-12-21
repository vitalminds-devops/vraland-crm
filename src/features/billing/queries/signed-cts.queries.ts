import "server-only";

import { db } from "@/db";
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
