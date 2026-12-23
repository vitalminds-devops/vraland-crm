-- A role's incentive on top of its commission: a fixed ₱ per sale, an extra % per sale, or a ₱
-- bonus when a user's wins in a Manila month reach a target. Won sales keep the incentive they
-- earned. Safe to run again.
ALTER TABLE "roles" ADD COLUMN IF NOT EXISTS "incentive_type" varchar(20);
ALTER TABLE "roles" ADD COLUMN IF NOT EXISTS "incentive_amount" numeric(18, 2);
ALTER TABLE "roles" ADD COLUMN IF NOT EXISTS "incentive_target" integer;
ALTER TABLE "deal_commissions" ADD COLUMN IF NOT EXISTS "incentive" numeric(18, 2) DEFAULT 0 NOT NULL;
