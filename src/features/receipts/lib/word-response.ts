import { NextResponse } from "next/server";

import { fillCts } from "@/features/deals/lib/cts";
import { redated, withMonth } from "@/features/receipts/lib/receipt";
import { appendScheduleTable } from "@/features/receipts/lib/schedule-table";
import { contentDisposition, documentDate, loadFileRecord } from "@/lib/http/file-route";
import { logError } from "@/lib/logger";
import { getDocumentStorage } from "@/lib/storage/document-storage";

/**
 * An AR or LOI download: the company's Word template filled with `load`'s fields, or a preview
 * of it with `?preview`, dated `?date=` instead when given. `label` names it in the error a broken template gives.
 */
export async function wordFileResponse(
  request: Request,
  id: string,
  load: (id: string) => Promise<{
    storageKey: string;
    fields: Record<string, string>;
    /** Table rows and their totals, which `?date=` doesn't touch. */
    table?: Record<string, string | Record<string, string>[]>;
    fileName: string;
  } | null>,
  label: "AR" | "LOI",
) {
  const record = await loadFileRecord(id, load);
  if (record instanceof NextResponse) return record;
  try {
    const template = await getDocumentStorage().get(record.storageKey);
    const params = new URL(request.url).searchParams;
    const fields = withMonth(
      redated(record.fields, documentDate(params.get("date"))),
      params.get("month"),
    );
    const filled = new Uint8Array(
      fillCts(template, { ...fields, ...record.table }, { preview: params.has("preview") }),
    );
    return new NextResponse(
      new Uint8Array(
        label === "AR" && record.table
          ? appendScheduleTable(filled, template, record.table)
          : filled,
      ),
      {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "Content-Disposition": contentDisposition("attachment", record.fileName),
          "Cache-Control": "private, no-store",
          "X-Content-Type-Options": "nosniff",
        },
      },
    );
  } catch (error) {
    logError(`${label} generation failed`, error, {
      operation: `${label.toLowerCase()}_download`,
      id,
    });
    return new NextResponse(`Couldn't make the ${label}. Check the template's fields.`, {
      status: 500,
    });
  }
}
