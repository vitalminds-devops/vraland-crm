-- The House improvement part of an opportunity's quoted total, kept apart like its parking part.
-- Safe to run again.
ALTER TABLE "deals" ADD COLUMN IF NOT EXISTS "house_improvement_amount" numeric(18, 2);
