-- Accounting Administrator: a system role with the same access as Administrator. Added to every
-- organization that has an Administrator role, with a copy of its current grants. Safe to run again.
INSERT INTO "roles" ("organization_id", "name", "slug", "description", "is_system", "data_scope")
SELECT a."organization_id", 'Accounting Administrator', 'accounting-administrator',
       'Same access as an Administrator.', true, 'organization'
FROM "roles" a
WHERE a."slug" = 'administrator'
ON CONFLICT ("organization_id", "slug") DO NOTHING;--> statement-breakpoint

INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT s."id", rp."permission_id"
FROM "roles" a
JOIN "role_permissions" rp ON rp."role_id" = a."id"
JOIN "roles" s ON s."organization_id" = a."organization_id" AND s."slug" = 'accounting-administrator'
WHERE a."slug" = 'administrator'
ON CONFLICT DO NOTHING;
