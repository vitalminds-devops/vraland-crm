-- An AR keeps the parking slots it paid for, so it is shared across their bill lines as well as
-- its units'. Safe to run again.
ALTER TABLE "acknowledgement_receipts" ADD COLUMN IF NOT EXISTS "parking_slot_ids" uuid[] DEFAULT '{}' NOT NULL;
