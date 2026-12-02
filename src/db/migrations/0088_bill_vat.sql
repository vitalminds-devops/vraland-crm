-- VAT per bill line (a percent of its unit price, 0 by default) and the bill's VAT in pesos. Safe to run again.
ALTER TABLE "bill_items" ADD COLUMN IF NOT EXISTS "vat_rate" numeric(5, 2) DEFAULT '0' NOT NULL;
ALTER TABLE "bills" ADD COLUMN IF NOT EXISTS "vat_amount" numeric(18, 2) DEFAULT '0' NOT NULL;
