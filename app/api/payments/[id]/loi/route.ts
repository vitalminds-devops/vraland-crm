import { getPaymentLoiFile } from "@/features/receipts/queries/payment-receipt.queries";
import { receiptLineIds } from "@/features/receipts/lib/receipt";
import { wordFileResponse } from "@/features/receipts/lib/word-response";

/** A reservation payment's letter of intent, filled from its AR; `?line=` merges others made with it. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return wordFileResponse(
    request,
    (await params).id,
    (id) => getPaymentLoiFile(id, receiptLineIds(new URL(request.url).searchParams.getAll("line"))),
    "LOI",
  );
}
