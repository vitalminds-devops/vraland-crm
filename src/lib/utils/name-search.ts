import { ilike, or, sql, type AnyColumn, type SQL } from "drizzle-orm";

/** A person's name matched either way round: "Juan Cruz", "Cruz Juan", "Juan" and "Cruz" all match. */
export const nameMatches = (first: AnyColumn | SQL, last: AnyColumn | SQL, pattern: string) =>
  or(
    ilike(sql`concat_ws(' ', ${first}, ${last})`, pattern),
    ilike(sql`concat_ws(' ', ${last}, ${first})`, pattern),
  );

/**
 * Whether one of the opportunity's contacts has a name like `pattern`, either way round or as
 * "CRUZ, JUAN". Written with table names, so it works in single-table selects on "deals" too.
 */
export const dealContactMatches = (pattern: string) => sql`exists (
  select 1 from "deal_contacts" dc join "contacts" c on c."id" = dc."contact_id"
  where dc."deal_id" = "deals"."id" and (
    concat_ws(' ', c."first_name", c."last_name") ilike ${pattern}
    or concat_ws(' ', c."last_name", c."first_name") ilike ${pattern}
    or concat_ws(', ', c."last_name", c."first_name") ilike ${pattern}))`;
