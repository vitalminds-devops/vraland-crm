-- Opportunities opened automatically (a lead when its contact is approved, another opportunity)
-- had their agent on the opportunity but not under Assigned to. Lists it there. Safe to run again.
INSERT INTO "deal_agents" ("deal_id", "user_id", "role")
SELECT d."id", d."primary_agent_user_id", 'primary'
FROM "deals" d
WHERE d."primary_agent_user_id" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "deal_agents" da WHERE da."deal_id" = d."id" AND da."role" = 'primary'
  )
ON CONFLICT DO NOTHING;
