import "server-only";

import { db } from "@/db";
import {
  AuthorizationError,
  canAccessResource,
  requireAuthorizationContext,
} from "@/lib/permissions/authorization";
import { canViewBilling } from "@/lib/permissions/policy";
import { latestSignedCts } from "../lib/signed-cts";

/** The opportunity's latest signed CTS, or null. */
export async function getSignedCtsDocumentId(dealId: string): Promise<string | null> {
  const context = await requireAuthorizationContext();
  if (!canViewBilling(context)) throw new AuthorizationError();
  if (!(await canAccessResource(context, { type: "deal", id: dealId }))) return null;
  return latestSignedCts(db, context.organizationId, dealId);
}
