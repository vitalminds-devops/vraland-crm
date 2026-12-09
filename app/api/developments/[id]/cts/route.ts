import { NextResponse } from "next/server";

import { getCtsTemplateRecord } from "@/features/developments/queries/development.queries";
import { contentDisposition, loadFileRecord } from "@/lib/http/file-route";
import { logError } from "@/lib/logger";
import { getDocumentStorage } from "@/lib/storage/document-storage";

/**
 * The development's CTS template (or with `?kind=fitOut`, its Fit-Out Agreement) as uploaded, to
 * edit in Word and upload again.
 */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fitOut = new URL(request.url).searchParams.get("kind") === "fitOut";
  const record = await loadFileRecord(id, (developmentId) =>
    getCtsTemplateRecord(developmentId, fitOut),
  );
  if (record instanceof NextResponse) return record;

  try {
    const body = await getDocumentStorage().get(record.storageKey);
    return new NextResponse(new Uint8Array(body), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": contentDisposition("attachment", record.name),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    logError("CTS template read failed", error, {
      operation: "development_cts_read",
      developmentId: id,
    });
    return new NextResponse("Template unavailable", { status: 404 });
  }
}
