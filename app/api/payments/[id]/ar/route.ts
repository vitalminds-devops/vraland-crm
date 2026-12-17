import { getPaymentReceiptFile } from "@/features/receipts/queries/payment-receipt.queries";
import { receiptLineIds } from "@/features/receipts/lib/receipt";
import { wordFileResponse } from "@/features/receipts/lib/word-response";

/** A payment's acknowledgement receipt, filled from its records; `?line=` merges others made with it. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return wordFileResponse(
    request,
    (await params).id,
    (id) =>
      getPaymentReceiptFile(id, receiptLineIds(new URL(request.url).searchParams.getAll("line"))),
    "AR",
  );
}
