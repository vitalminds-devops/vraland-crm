import { label } from "@/features/properties";
import { unitStatusLabel } from "@/features/properties/lib/unit-codes";
import {
  PROPERTY_EXPORT_LIMIT,
  exportPropertyUnits,
} from "@/features/properties/queries/property.queries";
import { csvMoney, limitNote } from "@/lib/http/csv";
import { xlsxResponse } from "@/lib/http/xlsx";
import { getAuthorizationContext } from "@/lib/permissions/authorization";
import { hasPermission } from "@/lib/permissions/policy";
import { manilaDate } from "@/lib/utils/manila-time";

/** Every unit the user may see, with its property, under the list's search, status and type. */
export async function GET(request: Request) {
  const context = await getAuthorizationContext();
  if (!context) return new Response("Authentication is required", { status: 401 });
  if (!hasPermission(context, "properties.view")) return new Response("Forbidden", { status: 403 });

  const params = new URL(request.url).searchParams;
  const rows = await exportPropertyUnits({
    search: params.get("search") || undefined,
    status: params.get("status") || undefined,
    type: params.get("type") || undefined,
  });

  // A to Z by property, then floor and unit (the query's order).
  return xlsxResponse(
    [
      [
        "Property code",
        "Property",
        "Development",
        "Floor",
        "Unit identifier",
        "Type",
        "Offer type",
        "Property status",
        "Unit status",
        "City",
        "Province",
        "Unit price",
        "Currency",
      ],
      ...rows.map((row) => [
        row.code,
        row.title,
        row.developmentName,
        row.floorLabel,
        row.unitCode,
        label(row.type),
        row.listingType && label(row.listingType),
        label(row.status),
        row.unitStatus && unitStatusLabel(row.unitStatus),
        row.city,
        row.province,
        csvMoney(row.unitPrice),
        row.currency,
      ]),
      ...limitNote(rows.length, PROPERTY_EXPORT_LIMIT),
    ],
    `vra-properties-${manilaDate()}.xlsx`,
  );
}
