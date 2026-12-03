-- Each development's Contract to Sell template (a Word file with {fields}) and its file name. Safe to run again.
ALTER TABLE "developments" ADD COLUMN IF NOT EXISTS "cts_template_storage_key" text;
ALTER TABLE "developments" ADD COLUMN IF NOT EXISTS "cts_template_name" varchar(255);
