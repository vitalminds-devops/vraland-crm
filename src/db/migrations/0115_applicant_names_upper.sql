-- The applicant's names on each bill in capitals, as Edit bill now saves them. Safe to run again.
UPDATE "bills"
SET "applicant_details" = "applicant_details" || jsonb_strip_nulls(jsonb_build_object(
  'lastName', upper("applicant_details"->>'lastName'),
  'firstName', upper("applicant_details"->>'firstName'),
  'middleName', upper("applicant_details"->>'middleName')
))
WHERE "applicant_details" IS NOT NULL
  AND ("applicant_details"->>'lastName' IS DISTINCT FROM upper("applicant_details"->>'lastName')
    OR "applicant_details"->>'firstName' IS DISTINCT FROM upper("applicant_details"->>'firstName')
    OR "applicant_details"->>'middleName' IS DISTINCT FROM upper("applicant_details"->>'middleName'));
