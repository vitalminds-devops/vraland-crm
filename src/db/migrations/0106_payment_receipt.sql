-- Each payment an AR became points back to it, so voiding one voids the AR's other shares too
-- and the AR waits to be recorded again. Safe to run again.
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "receipt_id" uuid REFERENCES "acknowledgement_receipts"("id") ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS "payments_receipt_id_idx" ON "payments" ("receipt_id");
