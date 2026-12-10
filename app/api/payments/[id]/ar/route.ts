import { getPaymentReceiptFile } from "@/features/receipts/queries/payment-receipt.queries";
import { wordFileResponse } from "@/features/receipts/lib/word-response";

/** A payment's acknowledgement receipt, filled from its records. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return wordFileResponse(request, (await params).id, getPaymentReceiptFile, "AR");
}
