-- A unit type's VAT and miscellaneous fee, each a percent of its price, for the unit and for its
-- House improvement. New bills start their lines with them. Safe to run again.
ALTER TABLE "unit_types" ADD COLUMN IF NOT EXISTS "vat_rate" numeric(5, 2);
ALTER TABLE "unit_types" ADD COLUMN IF NOT EXISTS "miscellaneous_rate" numeric(5, 2);
ALTER TABLE "unit_types" ADD COLUMN IF NOT EXISTS "house_improvement_vat_rate" numeric(5, 2);
ALTER TABLE "unit_types" ADD COLUMN IF NOT EXISTS "house_improvement_miscellaneous_rate" numeric(5, 2);
