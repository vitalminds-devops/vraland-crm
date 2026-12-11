-- Commissions get their own permission, Manage commissions, apart from Manage roles. Everyone who
-- could manage roles (by role, or given it on their own) keeps commissions. Safe to run again.
INSERT INTO "permissions" ("key", "module", "description")
VALUES ('settings.commissions', 'settings', 'Set each role''s commission rate and splits on Commissions, and recalculate an opportunity''s commission.')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT rp."role_id", c."id"
FROM "role_permissions" rp
JOIN "permissions" m ON m."id" = rp."permission_id" AND m."key" = 'roles.manage'
CROSS JOIN "permissions" c
WHERE c."key" = 'settings.commissions'
ON CONFLICT DO NOTHING;

INSERT INTO "user_permissions" ("user_id", "permission_key", "granted", "assigned_by")
SELECT up."user_id", 'settings.commissions', up."granted", up."assigned_by"
FROM "user_permissions" up
WHERE up."permission_key" = 'roles.manage'
ON CONFLICT DO NOTHING;
