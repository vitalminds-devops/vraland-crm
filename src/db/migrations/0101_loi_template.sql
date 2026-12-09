-- The company's letter of intent (LOI) template, filled from a buyer's AR. Safe to run again.
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "loi_template_storage_key" text;
ALTER TABLE "organizations" ADD COLUMN IF NOT EXISTS "loi_template_name" varchar(255);
