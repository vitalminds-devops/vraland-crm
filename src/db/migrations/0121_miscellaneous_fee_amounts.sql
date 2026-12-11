-- A unit type's miscellaneous fee (and its House improvement's) is now a peso amount, not a percent
-- of the price. Each type keeps what it gave: its percent of its price, rounded to the centavo.
-- The percent columns stay, unused. Safe to run again.
ALTER TABLE "unit_types" ADD COLUMN IF NOT EXISTS "miscellaneous_fee" numeric(18, 2);
ALTER TABLE "unit_types" ADD COLUMN IF NOT EXISTS "house_improvement_miscellaneous_fee" numeric(18, 2);
UPDATE "unit_types"
SET "miscellaneous_fee" = round("price" * "miscellaneous_rate" / 100, 2)
WHERE "miscellaneous_fee" IS NULL AND "miscellaneous_rate" IS NOT NULL AND "price" IS NOT NULL;
UPDATE "unit_types"
SET "house_improvement_miscellaneous_fee" =
  round("house_improvement_price" * "house_improvement_miscellaneous_rate" / 100, 2)
WHERE "house_improvement_miscellaneous_fee" IS NULL
  AND "house_improvement_miscellaneous_rate" IS NOT NULL
  AND "house_improvement_price" IS NOT NULL;
-- Parking types (kept as a list on the property) likewise: each percent becomes its amount.
UPDATE "properties" p
SET "parking_types" = (
  SELECT jsonb_agg(
    CASE
      WHEN t->>'miscellaneousRate' IS NOT NULL AND t->>'price' IS NOT NULL
        AND t->>'miscellaneousFee' IS NULL
      THEN (t - 'miscellaneousRate') || jsonb_build_object(
        'miscellaneousFee',
        round((t->>'price')::numeric * (t->>'miscellaneousRate')::numeric / 100, 2)::text
      )
      ELSE t - 'miscellaneousRate'
    END
    ORDER BY e.ord
  )
  FROM jsonb_array_elements(p."parking_types") WITH ORDINALITY AS e(t, ord)
)
WHERE EXISTS (
  SELECT 1 FROM jsonb_array_elements(p."parking_types") t WHERE t ? 'miscellaneousRate'
);
