import "server-only";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import { contacts, dealContacts, deals, parkingSlots, units } from "@/db/schema";
import { formatContactName } from "@/features/contacts/lib/helpers";
import type { AuthorizationContext } from "@/lib/permissions/policy";

/**
 * Who reserved or bought each of a property's units and parking slots: the primary contact of the
 * deal holding it, by unit or slot id. Empty without See unit owners.
 */
export async function getUnitOwners(
  context: AuthorizationContext,
  propertyId: string,
): Promise<Record<string, string>> {
  if (!context.permissions.has("properties.view_owners")) return {};
  const owner = (holder: typeof units | typeof parkingSlots) =>
    db
      .select({
        id: holder.id,
        firstName: contacts.firstName,
        middleName: contacts.middleName,
        lastName: contacts.lastName,
      })
      .from(holder)
      .innerJoin(deals, eq(deals.id, holder.reservedDealId))
      .innerJoin(
        dealContacts,
        and(eq(dealContacts.dealId, deals.id), eq(dealContacts.isPrimary, true)),
      )
      .innerJoin(contacts, eq(contacts.id, dealContacts.contactId))
      .where(
        and(
          eq(holder.propertyId, propertyId),
          inArray(holder.status, ["deposit_paid", "sold"]),
          eq(deals.organizationId, context.organizationId),
          isNull(deals.deletedAt),
        ),
      );
  const rows = (await Promise.all([owner(units), owner(parkingSlots)])).flat();
  return Object.fromEntries(rows.map((row) => [row.id, formatContactName(row)]));
}
