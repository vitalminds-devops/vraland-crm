-- A spouse's last, first and middle names, kept apart so the CTS states them in order. The old
-- single field moves into the first name so nothing is lost; spouse_name keeps the full name.
-- Safe to run again.
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "spouse_first_name" varchar(120);
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "spouse_middle_name" varchar(120);
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "spouse_last_name" varchar(120);
UPDATE "contacts" SET "spouse_first_name" = "spouse_name"
WHERE "spouse_name" IS NOT NULL AND "spouse_first_name" IS NULL
  AND "spouse_middle_name" IS NULL AND "spouse_last_name" IS NULL;
