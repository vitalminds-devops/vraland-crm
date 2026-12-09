-- The company's acknowledgement receipt (AR) template, and each AR generated from it: who paid,
-- for which lead, and the filled-in fields so it downloads the same again. Safe to run again.
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "ar_template_storage_key" text;
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "ar_template_name" varchar(255);
CREATE TABLE IF NOT EXISTS "acknowledgement_receipts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "contact_id" uuid NOT NULL REFERENCES "contacts"("id") ON DELETE CASCADE,
  "deal_id" uuid REFERENCES "deals"("id") ON DELETE SET NULL,
  "amount" numeric(18, 2) NOT NULL,
  "paid_on" date NOT NULL,
  "method" varchar(20) NOT NULL,
  "fields" jsonb NOT NULL,
  "created_by" uuid REFERENCES "users"("id") ON DELETE SET NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "acknowledgement_receipts_contact_id_idx" ON "acknowledgement_receipts" ("contact_id");
CREATE INDEX IF NOT EXISTS "acknowledgement_receipts_deal_id_idx" ON "acknowledgement_receipts" ("deal_id");
