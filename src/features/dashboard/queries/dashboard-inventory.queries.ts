import "server-only";

import { and, count, desc, eq, isNull, sql } from "drizzle-orm";

import { db } from "@/db";
import { properties, parkingSlots, units } from "@/db/schema";
import {
  grantedParkingCondition,
  grantedPropertyCondition,
  grantedUnitsCondition,
} from "@/lib/permissions/property-access";

import type { DashboardScope } from "./dashboard-scope.queries";

/** Properties, floors, units and parking. */
export async function inventoryRows({ context, propertyScope }: DashboardScope) {
  const [unitAvailabilityRows, parkingAvailabilityRows, propertyUnitRows] = await Promise.all([
    // Units the viewer can see, and how many are still available.
    db
      .select({
        total: count(),
        available: sql<number>`(count(*) filter (where ${units.status} = 'available'))::int`,
        sold: sql<number>`(count(*) filter (where ${units.status} = 'sold'))::int`,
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
        sold: sql<number>`(count(*) filter (where ${parkingSlots.status} = 'sold'))::int`,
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
        sold: sql<number>`(count(${units.id}) filter (where ${units.status} = 'sold'))::int`,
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
  ]);
  return {
    unitAvailabilityRows,
    parkingAvailabilityRows,
    propertyUnitRows,
  };
}
