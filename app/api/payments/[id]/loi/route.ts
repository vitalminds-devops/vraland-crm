import { getPaymentLoiFile } from "@/features/receipts/queries/payment-receipt.queries";
import { wordFileResponse } from "@/features/receipts/lib/word-response";

/** A reservation payment's letter of intent, filled from its AR. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return wordFileResponse(request, (await params).id, getPaymentLoiFile, "LOI");
}
