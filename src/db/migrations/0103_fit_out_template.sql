-- Each development's Fit-Out Agreement template, made for House improvement bill lines beside the
-- Contract to Sell for its units. Safe to run again.
ALTER TABLE "developments" ADD COLUMN IF NOT EXISTS "fit_out_template_storage_key" text;
ALTER TABLE "developments" ADD COLUMN IF NOT EXISTS "fit_out_template_name" varchar(255);
