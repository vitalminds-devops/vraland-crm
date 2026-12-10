-- ARs typed in before ARs came from payments keep the names they were made with: the buyer, and
-- who received the money. In capitals, like every name in the CRM now. Safe to run again.
UPDATE "acknowledgement_receipts"
SET "fields" = "fields" || jsonb_strip_nulls(jsonb_build_object(
  'buyer_name', upper("fields"->>'buyer_name'),
  'received_by', upper("fields"->>'received_by')
))
WHERE "fields"->>'buyer_name' IS DISTINCT FROM upper("fields"->>'buyer_name')
   OR "fields"->>'received_by' IS DISTINCT FROM upper("fields"->>'received_by');
