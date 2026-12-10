-- Where a bill line's MCC is paid: spread over its monthly payments (as before), or all with its
-- Balance. Safe to run again.
ALTER TABLE "bill_items" ADD COLUMN IF NOT EXISTS "misc_on_balance" boolean DEFAULT false NOT NULL;
