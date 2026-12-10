-- Payments recorded from an AR before 0106 point back to it, so voiding one puts the AR back in
-- Waiting ARs instead of leaving it marked recorded. Only the payment the AR names is linked.
-- Safe to run again.
UPDATE "payments" p
SET "receipt_id" = ar."id"
FROM "acknowledgement_receipts" ar
WHERE ar."payment_id" = p."id" AND p."receipt_id" IS NULL;
