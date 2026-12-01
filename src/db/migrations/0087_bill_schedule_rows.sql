-- A bill's payment schedule: one row per due payment, edited by staff. Safe to run again.
CREATE TABLE IF NOT EXISTS "bill_schedule_rows" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "bill_id" uuid NOT NULL REFERENCES "bills"("id") ON DELETE CASCADE,
  "position" integer DEFAULT 0 NOT NULL,
  "label" varchar(60) NOT NULL,
  "due_on" date NOT NULL,
  "amount" numeric(18, 2) NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "bill_schedule_rows_bill_id_idx" ON "bill_schedule_rows" ("bill_id", "position");
