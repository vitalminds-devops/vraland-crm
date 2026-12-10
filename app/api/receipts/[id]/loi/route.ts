import { getLoiFile } from "@/features/receipts/queries/receipt.queries";
import { wordFileResponse } from "@/features/receipts/lib/word-response";

/** A buyer's letter of intent from an AR made before ARs came from payments. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return wordFileResponse(request, (await params).id, getLoiFile, "LOI");
}
