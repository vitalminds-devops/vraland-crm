-- Contacts' names, and their spouses', in capitals, as every form now saves them. Safe to run again.
UPDATE "contacts"
SET "first_name" = upper("first_name"),
    "middle_name" = upper("middle_name"),
    "last_name" = upper("last_name"),
    "spouse_first_name" = upper("spouse_first_name"),
    "spouse_middle_name" = upper("spouse_middle_name"),
    "spouse_last_name" = upper("spouse_last_name")
WHERE "first_name" IS DISTINCT FROM upper("first_name")
   OR "middle_name" IS DISTINCT FROM upper("middle_name")
   OR "last_name" IS DISTINCT FROM upper("last_name")
   OR "spouse_first_name" IS DISTINCT FROM upper("spouse_first_name")
   OR "spouse_middle_name" IS DISTINCT FROM upper("spouse_middle_name")
   OR "spouse_last_name" IS DISTINCT FROM upper("spouse_last_name");
