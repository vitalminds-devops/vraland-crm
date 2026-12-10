import { getReceiptFile } from "@/features/receipts/queries/receipt.queries";
import { wordFileResponse } from "@/features/receipts/lib/word-response";

/** An acknowledgement receipt made before ARs came from payments, filled with its saved fields. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return wordFileResponse(request, (await params).id, getReceiptFile, "AR");
}
