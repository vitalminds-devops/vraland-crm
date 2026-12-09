import { NextResponse } from "next/server";

import { fillCts } from "@/features/deals/lib/cts";
import { getLoiFile } from "@/features/receipts/queries/receipt.queries";
import { contentDisposition, loadFileRecord } from "@/lib/http/file-route";
import { logError } from "@/lib/logger";
import { getDocumentStorage } from "@/lib/storage/document-storage";

/** A buyer's letter of intent: the company's LOI template filled from their AR. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const record = await loadFileRecord(id, getLoiFile);
  if (record instanceof NextResponse) return record;

  try {
    const template = await getDocumentStorage().get(record.storageKey);
    const preview = new URL(request.url).searchParams.has("preview");
    return new NextResponse(new Uint8Array(fillCts(template, record.fields, { preview })), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": contentDisposition("attachment", record.fileName),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    logError("LOI generation failed", error, { operation: "loi_download", receiptId: id });
    return new NextResponse("Couldn't make the LOI. Check the template's fields.", { status: 500 });
  }
}
