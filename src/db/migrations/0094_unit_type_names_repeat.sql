-- A property can have several unit types with the same name (two "2BR" designs at different prices). Safe to run again.
ALTER TABLE "unit_types" DROP CONSTRAINT IF EXISTS "unit_types_property_id_name_unique";
CREATE INDEX IF NOT EXISTS "unit_types_property_idx" ON "unit_types" ("property_id");
