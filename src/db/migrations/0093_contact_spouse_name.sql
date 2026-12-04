-- A married contact's spouse, asked for when Civil status is Married (and filled into the CTS). Safe to run again.
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "spouse_name" varchar(180);
