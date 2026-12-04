import "server-only";
import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { db } from "@/db";
import { properties, unitTypes, units } from "@/db/schema";
import { AuthorizationError, requireAuthorizationContext } from "@/lib/permissions/authorization";
import { canViewBilling } from "@/lib/permissions/policy";

/** The bill's units for the computation sheet's header: identifier, type, floor area and tower. */
export async function getSheetUnits(unitIds: readonly string[]) {
  const context = await requireAuthorizationContext();
  if (!canViewBilling(context)) throw new AuthorizationError();
  if (!unitIds.length) return [];
  return db
    .select({
      code: units.identifier,
      type: unitTypes.name,
      area: sql<string | null>`coalesce(${units.floorArea}, ${unitTypes.floorArea})`,
      property: properties.title,
    })
    .from(units)
    .innerJoin(properties, eq(units.propertyId, properties.id))
    .leftJoin(unitTypes, eq(units.unitTypeId, unitTypes.id))
    .where(
      and(inArray(units.id, [...unitIds]), eq(properties.organizationId, context.organizationId)),
    )
    .orderBy(asc(units.identifier));
}
