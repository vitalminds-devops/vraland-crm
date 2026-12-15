import { NextResponse } from "next/server";

import { ctsFields, fillCts } from "@/features/deals/lib/cts";
import { getDealCts } from "@/features/deals/queries/deal-cts.queries";
import { contentDisposition, documentDate, loadFileRecord } from "@/lib/http/file-route";
import { logError } from "@/lib/logger";
import { getDocumentStorage } from "@/lib/storage/document-storage";

/**
 * The opportunity's Contract to Sell for one bill line (`?line=`, a unit or parking slot): its
 * development's template with every field filled in, signed `?date=` instead of today when given.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(request.url);
  const line = url.searchParams.get("line");
  const record = await loadFileRecord(id, (dealId) => getDealCts(dealId, line)).catch(
    (error: unknown) => {
      // The data couldn't be read (a database not yet migrated, for one), not the template.
      logError("CTS data read failed", error, { operation: "deal_cts_read", dealId: id });
      return new NextResponse("Couldn't read this opportunity's details. Try again.", {
        status: 500,
      });
    },
  );
  if (record instanceof NextResponse) return record;

  try {
    const template = await getDocumentStorage().get(record.storageKey);
    const preview = url.searchParams.has("preview");
    const on = documentDate(url.searchParams.get("date")) ?? record.input.signing.on;
    const input = { ...record.input, signing: { ...record.input.signing, on } };
    const file = fillCts(template, ctsFields(input), { preview });
    return new NextResponse(new Uint8Array(file), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": contentDisposition("attachment", record.fileName),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    logError("CTS generation failed", error, { operation: "deal_cts_generate", dealId: id });
    return new NextResponse("Couldn't make the CTS. Check the template's fields.", { status: 500 });
  }
}
