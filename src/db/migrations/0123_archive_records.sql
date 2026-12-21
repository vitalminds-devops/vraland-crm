-- Calendar events, document requirements, campaigns, follow-ups, templates, developments and
-- unit types are archived instead of deleted. Names and codes stay unique among live rows only,
-- so an archived one doesn't block a new one. Safe to run again.
ALTER TABLE "calendar_events" ADD COLUMN IF NOT EXISTS "archived_at" timestamptz;
ALTER TABLE "contact_document_requirements" ADD COLUMN IF NOT EXISTS "archived_at" timestamptz;
ALTER TABLE "campaigns" ADD COLUMN IF NOT EXISTS "archived_at" timestamptz;
ALTER TABLE "automation_sequences" ADD COLUMN IF NOT EXISTS "archived_at" timestamptz;
ALTER TABLE "email_templates" ADD COLUMN IF NOT EXISTS "archived_at" timestamptz;
ALTER TABLE "sms_templates" ADD COLUMN IF NOT EXISTS "archived_at" timestamptz;
ALTER TABLE "developments" ADD COLUMN IF NOT EXISTS "archived_at" timestamptz;
ALTER TABLE "unit_types" ADD COLUMN IF NOT EXISTS "archived_at" timestamptz;

ALTER TABLE "contact_document_requirements"
  DROP CONSTRAINT IF EXISTS "contact_document_requirements_contact_id_document_type_unique";
CREATE UNIQUE INDEX IF NOT EXISTS "contact_document_requirements_contact_id_document_type_unique"
  ON "contact_document_requirements" ("contact_id", "document_type") WHERE "archived_at" IS NULL;

ALTER TABLE "email_templates" DROP CONSTRAINT IF EXISTS "email_templates_organization_id_name_unique";
CREATE UNIQUE INDEX IF NOT EXISTS "email_templates_organization_id_name_unique"
  ON "email_templates" ("organization_id", "name") WHERE "archived_at" IS NULL;

ALTER TABLE "sms_templates" DROP CONSTRAINT IF EXISTS "sms_templates_organization_id_name_unique";
CREATE UNIQUE INDEX IF NOT EXISTS "sms_templates_organization_id_name_unique"
  ON "sms_templates" ("organization_id", "name") WHERE "archived_at" IS NULL;

ALTER TABLE "developments" DROP CONSTRAINT IF EXISTS "developments_organization_id_code_unique";
CREATE UNIQUE INDEX IF NOT EXISTS "developments_organization_id_code_unique"
  ON "developments" ("organization_id", "code") WHERE "archived_at" IS NULL;

-- Lists filter on live rows; the calendar already has (organization_id, start_at).
CREATE INDEX IF NOT EXISTS "calendar_events_archived_at_idx"
  ON "calendar_events" ("organization_id", "archived_at");
CREATE INDEX IF NOT EXISTS "campaigns_org_archived_idx" ON "campaigns" ("organization_id", "archived_at");
CREATE INDEX IF NOT EXISTS "automation_sequences_org_archived_idx"
  ON "automation_sequences" ("organization_id", "archived_at");
CREATE INDEX IF NOT EXISTS "developments_org_archived_idx"
  ON "developments" ("organization_id", "archived_at");
