import "server-only";

import { and, count, desc, eq, isNull, sql } from "drizzle-orm";

import { db } from "@/db";
import { properties, parkingSlots, units, unitTypes } from "@/db/schema";
import {
  grantedParkingCondition,
  grantedPropertyCondition,
  grantedUnitsCondition,
} from "@/lib/permissions/property-access";

import type { DashboardScope } from "./dashboard-scope.queries";

/** Properties, floors, units and parking. Sold includes reserved: a paid reservation is a sale. */
export async function inventoryRows({ context, propertyScope }: DashboardScope) {
  const typeName = sql<string>`coalesce(${unitTypes.name}, 'No type')`;
  const [unitAvailabilityRows, parkingAvailabilityRows, propertyUnitRows, soldByTypeRows] =
    await Promise.all([
      // Units the viewer can see, and how many are still available.
      db
        .select({
          total: count(),
          available: sql<number>`(count(*) filter (where ${units.status} = 'available'))::int`,
          sold: sql<number>`(count(*) filter (where ${units.status} in ('deposit_paid', 'sold')))::int`,
        })
        .from(units)
        .innerJoin(properties, eq(units.propertyId, properties.id))
        .where(
          and(
            eq(properties.organizationId, context.organizationId),
            isNull(properties.deletedAt),
            grantedUnitsCondition(context, {
              propertyId: units.propertyId,
              floorId: units.floorId,
              unitId: units.id,
            }),
            propertyScope,
          ),
        ),
      // Parking slots the viewer can see, and how many are still available.
      db
        .select({
          total: count(),
          available: sql<number>`(count(*) filter (where ${parkingSlots.status} = 'available'))::int`,
          sold: sql<number>`(count(*) filter (where ${parkingSlots.status} in ('deposit_paid', 'sold')))::int`,
        })
        .from(parkingSlots)
        .innerJoin(properties, eq(parkingSlots.propertyId, properties.id))
        .where(
          and(
            eq(properties.organizationId, context.organizationId),
            isNull(properties.deletedAt),
            grantedParkingCondition(context, {
              propertyId: parkingSlots.propertyId,
              parkingSlotId: parkingSlots.id,
            }),
            propertyScope,
          ),
        ),
      // Each property the viewer can see, with its visible units and how many are sold.
      db
        .select({
          id: properties.id,
          title: properties.title,
          status: properties.status,
          units: sql<number>`count(${units.id})::int`,
          sold: sql<number>`(count(${units.id}) filter (where ${units.status} in ('deposit_paid', 'sold')))::int`,
          // Every property in access, though only the first 8 are loaded.
          total: sql<number>`(count(*) over ())::int`,
        })
        .from(properties)
        .leftJoin(
          units,
          and(
            eq(units.propertyId, properties.id),
            grantedUnitsCondition(context, {
              propertyId: units.propertyId,
              floorId: units.floorId,
              unitId: units.id,
            }),
          ),
        )
        .where(
          and(
            eq(properties.organizationId, context.organizationId),
            isNull(properties.deletedAt),
            grantedPropertyCondition(context, { propertyId: properties.id }),
            propertyScope,
          ),
        )
        .groupBy(properties.id)
        // For sale first, then the ones with the most units.
        .orderBy(sql`${properties.status} = 'active' desc`, desc(sql`count(${units.id})`))
        .limit(8),
      // Units sold by their type's name, the same name in every tower counted together.
      db
        .select({
          name: typeName,
          sold: sql<number>`(count(*) filter (where ${units.status} in ('deposit_paid', 'sold')))::int`,
          total: count(),
        })
        .from(units)
        .innerJoin(properties, eq(units.propertyId, properties.id))
        .leftJoin(unitTypes, eq(unitTypes.id, units.unitTypeId))
        .where(
          and(
            eq(properties.organizationId, context.organizationId),
            isNull(properties.deletedAt),
            grantedUnitsCondition(context, {
              propertyId: units.propertyId,
              floorId: units.floorId,
              unitId: units.id,
            }),
            propertyScope,
          ),
        )
        .groupBy(typeName)
        .orderBy(desc(sql`count(*) filter (where ${units.status} in ('deposit_paid', 'sold'))`), typeName)
        .limit(12),
    ]);
  return {
    unitAvailabilityRows,
    parkingAvailabilityRows,
    propertyUnitRows,
    soldByTypeRows,
  };
}
