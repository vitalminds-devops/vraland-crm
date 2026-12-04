-- Each unit or parking slot on a bill keeps its own reservation fee and monthly amortization;
-- empty takes its share of the opportunity's quoted terms. Safe to run again.
ALTER TABLE "bill_items" ADD COLUMN IF NOT EXISTS "reservation_fee" numeric(18, 2);
ALTER TABLE "bill_items" ADD COLUMN IF NOT EXISTS "monthly_amortization" numeric(18, 2);
