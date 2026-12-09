-- An AR keeps what a payment needs, so it becomes one when the opportunity's bill is created, and
-- the units it was for, so Move to Opportunity starts from them. Safe to run again.
ALTER TABLE "acknowledgement_receipts" ADD COLUMN IF NOT EXISTS "classification" varchar(20) DEFAULT 'reservation' NOT NULL;
ALTER TABLE "acknowledgement_receipts" ADD COLUMN IF NOT EXISTS "reference_no" varchar(120);
ALTER TABLE "acknowledgement_receipts" ADD COLUMN IF NOT EXISTS "development_id" uuid REFERENCES "developments"("id") ON DELETE SET NULL;
ALTER TABLE "acknowledgement_receipts" ADD COLUMN IF NOT EXISTS "property_id" uuid REFERENCES "properties"("id") ON DELETE SET NULL;
ALTER TABLE "acknowledgement_receipts" ADD COLUMN IF NOT EXISTS "unit_ids" uuid[] DEFAULT '{}' NOT NULL;
ALTER TABLE "acknowledgement_receipts" ADD COLUMN IF NOT EXISTS "payment_id" uuid REFERENCES "payments"("id") ON DELETE SET NULL;
