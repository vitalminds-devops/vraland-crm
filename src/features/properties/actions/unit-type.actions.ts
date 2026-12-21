"use server";

import { toAmount } from "@/lib/utils/money";
import { and, count, eq, isNull, notInArray } from "drizzle-orm";
import { z } from "zod";
import { ActionErrorCode } from "@/lib/errors/action-error";
import { revalidateProperty } from "../lib/revalidate-property";
import { db } from "@/db";
import { auditLogs, properties, unitTypes, units } from "@/db/schema";
import { requirePermission } from "@/lib/permissions/authorization";
import { hasPermission } from "@/lib/permissions/policy";
import { logError } from "@/lib/logger";
import { outOfScope } from "@/lib/errors";
import {
  type ActionResult,
  databaseFailure,
  failure,
  failureFrom,
  notFoundFailure,
  success,
  validationFailure,
  validationFailureFromZod,
} from "@/lib/types/action-result";
import { canWriteProperty } from "../queries/property-scope.queries";
import { changesMoney, heldPriceMessage, pricesNeedPermission } from "../lib/price-changes";
import { designFacts, REPRICED_STATUSES } from "../lib/floor-layout";
import { unitDetailsSchema, unitTypeSchema } from "../schemas/floor-layout.schema";

/** Adds a unit type with its design, or updates one when `id` is given. */
export async function saveUnitType(input: unknown): Promise<ActionResult<{ id: string }>> {
  const context = await requirePermission("properties.manage_units");
  const parsed = unitTypeSchema.safeParse(input);
  if (!parsed.success) return validationFailureFromZod(parsed.error);
  const value = parsed.data;
  if (!(await canWriteProperty(context, value.propertyId))) return failure(outOfScope());

  const [property] = await db
    .select({ id: properties.id })
    .from(properties)
    .where(
      and(
        eq(properties.id, value.propertyId),
        eq(properties.organizationId, context.organizationId),
        isNull(properties.deletedAt),
      ),
    )
    .limit(1);
  if (!property) return notFoundFailure("Property");

  // No price means no House improvement, so its fees go too.
  const hasHouseImprovement = value.houseImprovementPrice !== null;
  const houseImprovement = {
    houseImprovementPrice: toAmount(value.houseImprovementPrice),
    houseImprovementReservationFee: hasHouseImprovement
      ? toAmount(value.houseImprovementReservationFee)
      : null,
    houseImprovementMonthlyAmortization: hasHouseImprovement
      ? toAmount(value.houseImprovementMonthlyAmortization)
      : null,
    houseImprovementVatRate: hasHouseImprovement ? toAmount(value.houseImprovementVatRate) : null,
    houseImprovementMiscellaneousFee: hasHouseImprovement
      ? toAmount(value.houseImprovementMiscellaneousFee)
      : null,
  };
  const rates = {
    vatRate: toAmount(value.vatRate),
    miscellaneousFee: toAmount(value.miscellaneousFee),
  };
  // Amounts need "Manage prices"; without it a type can still be designed and renamed.
  if (!hasPermission(context, "properties.manage_prices")) {
    const [current] = value.id
      ? await db
          .select({
            price: unitTypes.price,
            reservationFee: unitTypes.reservationFee,
            monthlyAmortization: unitTypes.monthlyAmortization,
            houseImprovementPrice: unitTypes.houseImprovementPrice,
            houseImprovementReservationFee: unitTypes.houseImprovementReservationFee,
            houseImprovementMonthlyAmortization: unitTypes.houseImprovementMonthlyAmortization,
            houseImprovementVatRate: unitTypes.houseImprovementVatRate,
            houseImprovementMiscellaneousFee: unitTypes.houseImprovementMiscellaneousFee,
            vatRate: unitTypes.vatRate,
            miscellaneousFee: unitTypes.miscellaneousFee,
          })
          .from(unitTypes)
          .where(and(eq(unitTypes.id, value.id), eq(unitTypes.propertyId, property.id)))
          .limit(1)
      : [];
    if (
      changesMoney(current, {
        price: toAmount(value.price),
        reservationFee: toAmount(value.reservationFee),
        monthlyAmortization: toAmount(value.monthlyAmortization),
        ...houseImprovement,
        ...rates,
      })
    )
      return failure(outOfScope(pricesNeedPermission));
  }

  // Size and bedrooms follow the design, so the plan and the numbers never disagree.
  const facts = designFacts(value.layout);
  const fields = {
    name: value.name,
    bedrooms: facts.bedrooms,
    floorArea: toAmount(facts.floorArea),
    price: toAmount(value.price),
    reservationFee: toAmount(value.reservationFee),
    monthlyAmortization: toAmount(value.monthlyAmortization),
    ...houseImprovement,
    ...rates,
    layout: value.layout,
    updatedAt: new Date(),
  };
  try {
    const saved = await db.transaction(async (tx) => {
      // Reserved and sold units that follow the type's price keep the price they were sold at.
      if (value.id) {
        const [before] = await tx
          .select({ price: unitTypes.price })
          .from(unitTypes)
          .where(and(eq(unitTypes.id, value.id), eq(unitTypes.propertyId, property.id)))
          .for("update");
        if (before?.price && changesMoney(before, { price: fields.price }))
          await tx
            .update(units)
            .set({ price: before.price })
            .where(
              and(
                eq(units.unitTypeId, value.id),
                eq(units.propertyId, property.id),
                isNull(units.price),
                notInArray(units.status, [...REPRICED_STATUSES]),
              ),
            );
      }
      const [row] = value.id
        ? await tx
            .update(unitTypes)
            .set(fields)
            .where(and(eq(unitTypes.id, value.id), eq(unitTypes.propertyId, property.id)))
            .returning({ id: unitTypes.id })
        : await tx
            .insert(unitTypes)
            .values({ ...fields, propertyId: property.id })
            .returning({ id: unitTypes.id });
      if (!row) return null;
      // Units with no price of their own follow the type's; one set on a unit (a corner 2BR
      // priced higher than the rest) stays, so types never undo per-unit pricing.
      await tx.insert(auditLogs).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        action: value.id ? "update" : "create",
        entityType: "unit_type",
        entityId: row.id,
        newValues: {
          propertyId: property.id,
          name: fields.name,
          bedrooms: fields.bedrooms,
          floorArea: fields.floorArea,
          price: fields.price,
        },
      });
      return { id: row.id };
    });
    if (!saved) return notFoundFailure("Unit type");
    revalidateProperty(property.id);
    return success(saved);
  } catch (error) {
    logError("Unit type save failed", error, { operation: "unit_type_save" });
    return databaseFailure("Couldn't save the unit type.");
  }
}

/**
 * Archives a unit type nobody uses. While units use it, their price, size and place on the floor
 * plans depend on it, so archiving is refused until they are removed or given another type.
 */
export async function archiveUnitType(id: string): Promise<ActionResult> {
  const context = await requirePermission("properties.manage_units");
  if (!z.uuid().safeParse(id).success) return notFoundFailure("Unit type");
  const [type] = await db
    .select({ id: unitTypes.id, propertyId: unitTypes.propertyId, name: unitTypes.name })
    .from(unitTypes)
    .innerJoin(properties, eq(unitTypes.propertyId, properties.id))
    .where(
      and(
        eq(unitTypes.id, id),
        eq(properties.organizationId, context.organizationId),
        isNull(unitTypes.archivedAt),
      ),
    )
    .limit(1);
  if (!type) return notFoundFailure("Unit type");
  if (!(await canWriteProperty(context, type.propertyId))) return failure(outOfScope());
  try {
    const outcome = await db.transaction(async (tx) => {
      // Locked so no floor can place a unit of this type while it is being archived.
      await tx
        .select({ id: unitTypes.id })
        .from(unitTypes)
        .where(eq(unitTypes.id, type.id))
        .for("update");
      const [used] = await tx
        .select({ value: count() })
        .from(units)
        .where(eq(units.unitTypeId, type.id));
      if (used && used.value > 0) return used.value;
      const now = new Date();
      await tx
        .update(unitTypes)
        .set({ archivedAt: now, updatedAt: now })
        .where(eq(unitTypes.id, type.id));
      await tx.insert(auditLogs).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        action: "archive",
        entityType: "unit_type",
        entityId: type.id,
        oldValues: { name: type.name, propertyId: type.propertyId },
        newValues: { archivedAt: now.toISOString() },
      });
      return 0;
    });
    if (outcome > 0)
      return failureFrom(
        ActionErrorCode.CONFLICT,
        `${outcome} ${outcome === 1 ? "unit uses" : "units use"} ${type.name}. Remove ${outcome === 1 ? "it" : "them"} in Design floor or give ${outcome === 1 ? "it" : "them"} another type first.`,
      );
    revalidateProperty(type.propertyId);
    return success();
  } catch (error) {
    logError("Unit type archive failed", error, { operation: "unit_type_archive" });
    return databaseFailure("Couldn't archive the unit type.");
  }
}

/** Sets a unit's type and its own size and price. */
export async function saveUnitDetails(input: unknown): Promise<ActionResult> {
  const context = await requirePermission("properties.manage_units");
  const parsed = unitDetailsSchema.safeParse(input);
  if (!parsed.success) return validationFailureFromZod(parsed.error);
  const value = parsed.data;
  const [unit] = await db
    .select({
      id: units.id,
      propertyId: units.propertyId,
      unitTypeId: units.unitTypeId,
      floorArea: units.floorArea,
      price: units.price,
      code: units.identifier,
      reservedDealId: units.reservedDealId,
      typePrice: unitTypes.price,
    })
    .from(units)
    .innerJoin(properties, eq(units.propertyId, properties.id))
    .leftJoin(unitTypes, eq(units.unitTypeId, unitTypes.id))
    .where(
      and(
        eq(units.id, value.unitId),
        eq(properties.organizationId, context.organizationId),
        isNull(properties.deletedAt),
      ),
    )
    .limit(1);
  if (!unit) return notFoundFailure("Unit");
  if (!(await canWriteProperty(context, unit.propertyId))) return failure(outOfScope());
  if (value.unitTypeId) {
    const [type] = await db
      .select({ id: unitTypes.id })
      .from(unitTypes)
      .where(
        and(
          eq(unitTypes.id, value.unitTypeId),
          eq(unitTypes.propertyId, unit.propertyId),
          isNull(unitTypes.archivedAt),
        ),
      )
      .limit(1);
    if (!type) return validationFailure("Choose a unit type of this property.");
  }
  if (
    !hasPermission(context, "properties.manage_prices") &&
    changesMoney({ price: unit.price }, { price: toAmount(value.price) })
  )
    return failure(outOfScope(pricesNeedPermission));
  // A reserved or sold unit's price is what the client agreed to; it changes only on the bill.
  if (unit.reservedDealId && changesMoney({ price: unit.price }, { price: toAmount(value.price) }))
    return validationFailure(heldPriceMessage(`Unit ${unit.code}`));

  const fields = {
    unitTypeId: value.unitTypeId,
    floorArea: toAmount(value.floorArea),
    // A held unit that followed its type's price keeps the price it was sold at under a new type.
    price:
      unit.reservedDealId && value.price === null && unit.price === null
        ? unit.typePrice
        : toAmount(value.price),
  };
  try {
    await db.transaction(async (tx) => {
      await tx
        .update(units)
        .set({ ...fields, updatedAt: new Date() })
        .where(eq(units.id, unit.id));
      await tx.insert(auditLogs).values({
        organizationId: context.organizationId,
        actorUserId: context.userId,
        action: "update",
        entityType: "unit",
        entityId: unit.id,
        oldValues: { unitTypeId: unit.unitTypeId, floorArea: unit.floorArea, price: unit.price },
        newValues: fields,
      });
    });
    revalidateProperty(unit.propertyId);
    return success();
  } catch (error) {
    logError("Unit details save failed", error, { operation: "unit_details_save" });
    return databaseFailure("Couldn't save the unit.");
  }
}
