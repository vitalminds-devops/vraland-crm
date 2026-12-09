-- A unit type can carry a House improvement with its own price, reservation fee and monthly
-- amortization; a bill gets a separate House improvement line for each such unit. Safe to run again.
ALTER TABLE "unit_types" ADD COLUMN IF NOT EXISTS "house_improvement_price" numeric(18, 2);
ALTER TABLE "unit_types" ADD COLUMN IF NOT EXISTS "house_improvement_reservation_fee" numeric(18, 2);
ALTER TABLE "unit_types" ADD COLUMN IF NOT EXISTS "house_improvement_monthly_amortization" numeric(18, 2);
ALTER TABLE "bill_items" ADD COLUMN IF NOT EXISTS "house_improvement" boolean DEFAULT false NOT NULL;
