-- Each unit or parking slot on a bill has its own payment schedule and payments. Rows and payments
-- from before stay unassigned (null) until staff assign them. Safe to run again.
ALTER TABLE "bill_schedule_rows" ADD COLUMN IF NOT EXISTS "bill_item_id" uuid REFERENCES "bill_items"("id") ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS "bill_schedule_rows_bill_item_id_idx" ON "bill_schedule_rows" ("bill_item_id");
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "bill_item_id" uuid REFERENCES "bill_items"("id") ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS "payments_bill_item_id_idx" ON "payments" ("bill_item_id");
