import { and, eq, inArray, isNull, or, sql, type AnyColumn } from "drizzle-orm";
import { roles, userRoles, users } from "@/db/schema";
import { agentRoleNames, agentRoleSlugs } from "./contact-options";

// Keep dropdown options and server-side assignment validation consistent.
export function eligibleAgent(organizationId: string) {
  return and(
    eq(users.organizationId, organizationId),
    eq(users.status, "active"),
    isNull(users.deletedAt),
    sql`exists (select 1 from ${userRoles} inner join ${roles} on ${roles.id} = ${userRoles.roleId}
      where ${userRoles.userId} = ${users.id} and ${roles.organizationId} = ${organizationId}
      and ${or(
        inArray(sql`lower(${roles.slug})`, [...agentRoleSlugs]),
        inArray(sql`lower(trim(${roles.name}))`, [...agentRoleNames]),
        // Any role paid its own commission can be a contact's Agent too (see canBeAgentRole).
        sql`${roles.commissionRate} > 0`,
      )})`,
  );
}

/**
 * A user's role names, comma-separated ("Agent", "Sales manager"), for showing beside their name.
 * Nothing inside has an `id` column: a query on users alone writes `userId` as a bare "id", which
 * would otherwise bind to the roles' id and find no roles.
 */
export const userRoleNames = (userId: AnyColumn) =>
  sql<string | null>`(select string_agg(r.name, ', ' order by r.name)
    from user_roles ur join (select "id" as role_id, name from roles) r using (role_id)
    where ur.user_id = ${userId})`;
