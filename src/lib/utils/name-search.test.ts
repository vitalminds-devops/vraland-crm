import { PgDialect } from "drizzle-orm/pg-core";
import { expect, it } from "vitest";
import { contacts } from "@/db/schema";
import { dealContactMatches, nameMatches } from "./name-search";

const dialect = new PgDialect();

it("matches a full name either way round", () => {
  const query = dialect.sqlToQuery(
    nameMatches(contacts.firstName, contacts.lastName, "%juan cruz%")!,
  );
  expect(query.sql).toContain('concat_ws(\' \', "contacts"."first_name", "contacts"."last_name")');
  expect(query.sql).toContain('concat_ws(\' \', "contacts"."last_name", "contacts"."first_name")');
  expect(query.params).toEqual(["%juan cruz%", "%juan cruz%"]);
});

it("finds an opportunity by any of its contacts' names", () => {
  const query = dialect.sqlToQuery(dealContactMatches("%cruz%"));
  expect(query.sql).toContain('dc."deal_id" = "deals"."id"');
  expect(query.params).toEqual(["%cruz%", "%cruz%", "%cruz%"]);
});
