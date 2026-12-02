-- Which notifications each user has read. Safe to run again.
CREATE TABLE IF NOT EXISTS "notification_reads" (
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "item_key" varchar(200) NOT NULL,
  "read_at" timestamp with time zone DEFAULT now() NOT NULL,
  PRIMARY KEY ("user_id", "item_key")
);
