-- An AR voided by billing no longer waits to be recorded, holds units or blocks its deal.
-- Safe to run again.
ALTER TABLE "acknowledgement_receipts" ADD COLUMN IF NOT EXISTS "voided_at" timestamp with time zone;
