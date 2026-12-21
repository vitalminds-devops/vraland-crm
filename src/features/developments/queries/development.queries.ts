import "server-only";
import { and, asc, count, desc, eq, ilike, inArray, isNotNull, isNull, or } from "drizzle-orm";
import { db } from "@/db";
import { developments, floors, properties, units } from "@/db/schema";
import { requirePermission } from "@/lib/permissions/authorization";
import {
  grantedFloorsCondition,
  grantedPropertyCondition,
  grantedUnitsCondition,
} from "@/lib/permissions/property-access";

export async function listDevelopments(input: {
  page: number;
  search?: string;
  status?: string;
  archived?: boolean;
}) {
  const context = await requirePermission("developments.view");
  const limit = 18;
  const where = and(
    eq(developments.organizationId, context.organizationId),
    input.archived ? isNotNull(developments.archivedAt) : isNull(developments.archivedAt),
    input.status ? eq(developments.status, input.status) : undefined,
    input.search
      ? or(
          ilike(developments.name, `%${input.search}%`),
          ilike(developments.code, `%${input.search}%`),
          ilike(developments.city, `%${input.search}%`),
          ilike(developments.province, `%${input.search}%`),
        )
      : undefined,
  );
  const [rows, total] = await Promise.all([
    db
      .select({
        id: developments.id,
        code: developments.code,
        name: developments.name,
        status: developments.status,
        city: developments.city,
        province: developments.province,
        launchDate: developments.launchDate,
        completionDate: developments.completionDate,
        coverImageStorageKey: developments.coverImageStorageKey,
      })
      .from(developments)
      .where(where)
      .orderBy(desc(developments.createdAt))
      .limit(limit)
      .offset((input.page - 1) * limit),
    db.select({ value: count() }).from(developments).where(where),
  ]);

  const ids = rows.map((row) => row.id);
  const [names, unitCounts] = rows.length
    ? await Promise.all([
        db
          .select({
            developmentId: properties.developmentId,
            title: properties.title,
          })
          .from(properties)
          .where(
            and(
              eq(properties.organizationId, context.organizationId),
              isNull(properties.deletedAt),
              grantedPropertyCondition(context, { propertyId: properties.id }),
              inArray(properties.developmentId, ids),
            ),
          )
          .orderBy(asc(properties.title)),
        // Units the user can see, in properties that are still listed.
        db
          .select({ developmentId: properties.developmentId, value: count() })
          .from(units)
          .innerJoin(properties, eq(units.propertyId, properties.id))
          .where(
            and(
              eq(properties.organizationId, context.organizationId),
              isNull(properties.deletedAt),
              inArray(properties.developmentId, ids),
              grantedUnitsCondition(context, {
                propertyId: units.propertyId,
                floorId: units.floorId,
                unitId: units.id,
              }),
            ),
          )
          .groupBy(properties.developmentId),
      ])
    : [[], []];

  return {
    rows: rows.map((row) => ({
      ...row,
      propertyNames: names
        .filter((name) => name.developmentId === row.id)
        .map((name) => name.title),
      unitCount: unitCounts.find((unit) => unit.developmentId === row.id)?.value ?? 0,
    })),
    total: total[0]?.value ?? 0,
    page: input.page,
    pages: Math.max(1, Math.ceil((total[0]?.value ?? 0) / limit)),
  };
}

export async function getDevelopment(id: string) {
  const context = await requirePermission("developments.view");
  const [record] = await db
    .select()
    .from(developments)
    .where(
      and(
        eq(developments.id, id),
        eq(developments.organizationId, context.organizationId),
        isNull(developments.archivedAt),
      ),
    )
    .limit(1);
  if (!record) return null;

  const propertyRows = await db
    .select({
      id: properties.id,
      code: properties.propertyCode,
      title: properties.title,
      propertyType: properties.propertyType,
      status: properties.status,
      addressLine1: properties.addressLine1,
      city: properties.city,
      floorCount: properties.floorCount,
      unitsPerFloor: properties.unitsPerFloor,
      unitIdentifierStyle: properties.unitIdentifierStyle,
    })
    .from(properties)
    .where(
      and(
        eq(properties.developmentId, id),
        eq(properties.organizationId, context.organizationId),
        isNull(properties.deletedAt),
        grantedPropertyCondition(context, { propertyId: properties.id }),
      ),
    )
    .orderBy(asc(properties.title));

  const propertyIds = propertyRows.map((property) => property.id);
  const [floorRows, unitRows] = propertyIds.length
    ? await Promise.all([
        db
          .select({
            id: floors.id,
            propertyId: floors.propertyId,
            level: floors.level,
            label: floors.label,
          })
          .from(floors)
          .where(
            and(
              inArray(floors.propertyId, propertyIds),
              grantedFloorsCondition(context, {
                propertyId: floors.propertyId,
                floorId: floors.id,
              }),
            ),
          )
          .orderBy(asc(floors.level)),
        db
          .select({
            id: units.id,
            propertyId: units.propertyId,
            floorId: units.floorId,
            code: units.identifier,
            status: units.status,
          })
          .from(units)
          .innerJoin(floors, eq(units.floorId, floors.id))
          .where(
            and(
              inArray(units.propertyId, propertyIds),
              grantedUnitsCondition(context, {
                propertyId: units.propertyId,
                floorId: units.floorId,
                unitId: units.id,
              }),
            ),
          )
          .orderBy(asc(floors.level), asc(units.identifier)),
      ])
    : [[], []];

  return {
    record,
    properties: propertyRows.map((property) => ({
      ...property,
      floors: floorRows
        .filter((floor) => floor.propertyId === property.id)
        .map((floor) => ({
          ...floor,
          units: unitRows.filter((unit) => unit.floorId === floor.id),
        })),
    })),
    unitCount: unitRows.length,
  };
}

export async function getDevelopmentCoverImageRecord(developmentId: string) {
  const context = await requirePermission("developments.view");
  const [row] = await db
    .select({
      id: developments.id,
      storageKey: developments.coverImageStorageKey,
      mimeType: developments.coverImageMimeType,
    })
    .from(developments)
    .where(
      and(
        eq(developments.id, developmentId),
        eq(developments.organizationId, context.organizationId),
      ),
    )
    .limit(1);
  return row ?? null;
}

/** One of the development's contract templates as uploaded: the CTS, or with `fitOut` the Fit-Out Agreement. */
export async function getCtsTemplateRecord(developmentId: string, fitOut = false) {
  const context = await requirePermission("developments.view");
  const [row] = await db
    .select({
      storageKey: fitOut
        ? developments.fitOutTemplateStorageKey
        : developments.ctsTemplateStorageKey,
      name: fitOut ? developments.fitOutTemplateName : developments.ctsTemplateName,
    })
    .from(developments)
    .where(
      and(
        eq(developments.id, developmentId),
        eq(developments.organizationId, context.organizationId),
      ),
    )
    .limit(1);
  return row?.storageKey
    ? {
        storageKey: row.storageKey,
        name: row.name ?? (fitOut ? "Fit-out template.docx" : "CTS template.docx"),
      }
    : null;
}

/** Each development's CTS template for the Documents page's Templates list, by name. */
export async function listCtsTemplates() {
  const context = await requirePermission("developments.update");
  return db
    .select({
      developmentId: developments.id,
      developmentName: developments.name,
      storageKey: developments.ctsTemplateStorageKey,
      name: developments.ctsTemplateName,
      fitOutStorageKey: developments.fitOutTemplateStorageKey,
      fitOutName: developments.fitOutTemplateName,
    })
    .from(developments)
    .where(
      and(eq(developments.organizationId, context.organizationId), isNull(developments.archivedAt)),
    )
    .orderBy(asc(developments.name))
    .limit(200);
}
