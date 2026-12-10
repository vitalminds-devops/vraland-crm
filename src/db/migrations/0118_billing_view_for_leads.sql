-- Master Broker and Sales Manager see billing (Payments, Paperwork's ARs and LOIs, the dashboard's
-- payment figures) like the brokers under them, without changing it. Safe to run again.
INSERT INTO "role_permissions" ("role_id", "permission_id")
SELECT r."id", p."id"
FROM "roles" r
CROSS JOIN "permissions" p
WHERE p."key" = 'billing.view'
  AND r."slug" IN ('master-broker', 'sales-manager')
ON CONFLICT DO NOTHING;
