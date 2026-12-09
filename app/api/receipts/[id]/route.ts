import { NextResponse } from "next/server";

import { fillCts } from "@/features/deals/lib/cts";
import { getReceiptFile } from "@/features/receipts/queries/receipt.queries";
import { contentDisposition, loadFileRecord } from "@/lib/http/file-route";
import { logError } from "@/lib/logger";
import { getDocumentStorage } from "@/lib/storage/document-storage";

/** An acknowledgement receipt: the company's AR template filled with the fields saved with it. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const record = await loadFileRecord(id, getReceiptFile);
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
    logError("AR generation failed", error, { operation: "receipt_download", receiptId: id });
    return new NextResponse("Couldn't make the AR. Check the template's fields.", { status: 500 });
  }
}
