import { sql } from "drizzle-orm";
import { userRoles, users } from "@/db/schema";

/**
 * How many current users hold the role a query reads. The role is named in full ("roles"."id"):
 * a select on roles alone writes its columns bare, and a bare "id" here would mean a user's id,
 * so every role would show 0 users.
 */
export const roleMemberCount = sql<number>`(select count(*)::int from ${userRoles}
  inner join ${users} on ${users.id} = ${userRoles.userId}
  where ${userRoles.roleId} = "roles"."id" and ${users.deletedAt} is null)`;
