import { eq, inArray } from "drizzle-orm";

import type { db } from "@/db";
import { dealCommissions } from "@/db/schema";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type Owners = { agentUserId: string | null; brokerUserId: string | null };

/**
 * Who a commission row belongs to after an opportunity changes hands: the seller's share goes to
 * the new agent, the broker's to the new broker, and the broker's share is dropped when the new
 * agent is their own broker (or there is none). Anyone else keeps theirs.
 */
export function commissionOwner(userId: string, from: Owners, to: Owners): string | null {
  if (userId === from.agentUserId) return to.agentUserId;
  if (userId === from.brokerUserId)
    return to.brokerUserId && to.brokerUserId !== to.agentUserId ? to.brokerUserId : null;
  return userId;
}

/**
 * Moves a won sale's commission (kept while it is reopened) to its new agent and broker, at the
 * rates it was won at. A deal never won has no rows, so nothing changes. The moved rows are
 * re-added rather than updated in place, so a swap (the new broker was the old agent) can't clash
 * on the one-row-per-person rule halfway through.
 */
export async function moveCommissions(tx: Tx, dealId: string, from: Owners, to: Owners) {
  const rows = await tx.select().from(dealCommissions).where(eq(dealCommissions.dealId, dealId));
  const moving = rows.filter((row) => commissionOwner(row.userId, from, to) !== row.userId);
  if (!moving.length) return;
  await tx.delete(dealCommissions).where(
    inArray(
      dealCommissions.id,
      moving.map((row) => row.id),
    ),
  );
  const moved = moving.flatMap((row) => {
    const userId = commissionOwner(row.userId, from, to);
    return userId ? [{ ...row, userId }] : [];
  });
  if (moved.length) await tx.insert(dealCommissions).values(moved);
}
