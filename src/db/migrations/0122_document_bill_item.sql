-- A signed CTS is filed per bill line (a unit, its House improvement, a parking slot). Safe to run again.
ALTER TABLE "documents" ADD COLUMN IF NOT EXISTS "bill_item_id" uuid;
DO $$ BEGIN
  ALTER TABLE "documents" ADD CONSTRAINT "documents_bill_item_id_fk"
    FOREIGN KEY ("bill_item_id") REFERENCES "bill_items"("id") ON DELETE SET NULL;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
CREATE INDEX IF NOT EXISTS "documents_bill_item_id_idx" ON "documents" ("bill_item_id");
