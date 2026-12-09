import { NextResponse } from "next/server";

import { getPaperworkTemplate } from "@/features/receipts/queries/receipt.queries";
import { contentDisposition } from "@/lib/http/file-route";
import { logError } from "@/lib/logger";
import { AuthorizationError } from "@/lib/permissions/authorization";
import { getDocumentStorage } from "@/lib/storage/document-storage";

/** The company's AR (or, with `?kind=loi`, LOI) template as uploaded, to edit and upload again. */
export async function GET(request: Request) {
  const kind = new URL(request.url).searchParams.get("kind") === "loi" ? "loi" : "ar";
  const record = await getPaperworkTemplate(kind).catch((error: unknown) => {
    if (!(error instanceof AuthorizationError)) throw error;
    const signedOut = error.message === "Authentication is required.";
    return new NextResponse(signedOut ? "Authentication is required" : "Forbidden", {
      status: signedOut ? 401 : 403,
    });
  });
  if (record instanceof NextResponse) return record;
  if (!record) return new NextResponse("Not found", { status: 404 });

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
    logError("AR template read failed", error, { operation: "ar_template_read" });
    return new NextResponse("Template unavailable", { status: 404 });
  }
}
