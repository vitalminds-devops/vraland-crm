-- Users' names in capitals, as Settings and the profile now save them, and the sign-in name made
-- from them. Safe to run again.
UPDATE "users"
SET "first_name" = upper("first_name"),
    "last_name" = upper("last_name")
WHERE "first_name" IS DISTINCT FROM upper("first_name")
   OR "last_name" IS DISTINCT FROM upper("last_name");
UPDATE "auth_users"
SET "name" = upper("name")
WHERE "name" IS DISTINCT FROM upper("name");
