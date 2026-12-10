-- Opportunity titles ("NAME — Development") with the contact's name in capitals, as new ones are
-- made. Only a title whose name part is its own contact's name changes, so a title typed by hand
-- stays as it is. Safe to run again.
UPDATE "deals" d
SET "title" = upper(split_part(d."title", ' — ', 1))
  || substring(d."title" from length(split_part(d."title", ' — ', 1)) + 1)
FROM "deal_contacts" dc
JOIN "contacts" c ON c."id" = dc."contact_id"
WHERE dc."deal_id" = d."id"
  AND dc."is_primary"
  AND split_part(d."title", ' — ', 1) IS DISTINCT FROM upper(split_part(d."title", ' — ', 1))
  AND upper(split_part(d."title", ' — ', 1)) IN (
    upper(c."last_name" || ', ' || c."first_name" || coalesce(' ' || nullif(c."middle_name", ''), '')),
    upper(c."last_name" || ', ' || c."first_name"),
    upper(c."first_name" || ' ' || c."last_name")
  );
