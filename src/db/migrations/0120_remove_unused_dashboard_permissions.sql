-- "Show summary" and "Show recent activity" on Dashboard were never shown by any panel, so ticking
-- them did nothing. They are gone from the catalog; drop them from the database too. role_permissions
-- rows go with the permissions rows (ON DELETE CASCADE); user_permissions stores the key, so delete
-- those rows explicitly. Re-runnable: deleting rows that are already gone does nothing.
DELETE FROM "user_permissions" WHERE "permission_key" IN ('dashboard.view_summary', 'dashboard.view_activity');--> statement-breakpoint
DELETE FROM "permissions" WHERE "key" IN ('dashboard.view_summary', 'dashboard.view_activity');
