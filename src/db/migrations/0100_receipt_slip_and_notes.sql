-- An AR keeps its transaction slip and notes, which carry over to the payment it becomes.
-- Safe to run again.
ALTER TABLE "acknowledgement_receipts" ADD COLUMN IF NOT EXISTS "transaction_slip_document_id" uuid REFERENCES "documents"("id") ON DELETE SET NULL;
ALTER TABLE "acknowledgement_receipts" ADD COLUMN IF NOT EXISTS "notes" text;
