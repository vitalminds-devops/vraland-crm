-- A payment's bank and branch, which its AR prints for a bank transfer. Payments recorded from
-- an AR take them from it. Safe to run again.
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "bank" varchar(120);
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "branch" varchar(120);
UPDATE "payments" p
SET "bank" = nullif(ar."fields"->>'bank', ''),
    "branch" = nullif(ar."fields"->>'branch', '')
FROM "acknowledgement_receipts" ar
WHERE p."receipt_id" = ar."id" AND p."bank" IS NULL AND p."branch" IS NULL;
