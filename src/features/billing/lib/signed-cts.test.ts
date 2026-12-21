import { drizzle } from "drizzle-orm/node-postgres";
import { expect, it, vi } from "vitest";
import { billItems, deals } from "@/db/schema";

vi.mock("server-only", () => ({}));
const { ctsSellsLine } = await import("./signed-cts");

it("sells parking and other lines, and units of the opportunity's own development only", () => {
  const text = drizzle
    .mock()
    .select({ id: billItems.id })
    .from(billItems)
    .where(ctsSellsLine(deals.developmentId))
    .toSQL().sql;
  expect(text).toContain(
    `"bill_items"."unit_id" is null or coalesce("units"."development_id", "properties"."development_id") is not distinct from "deals"."development_id"`,
  );
});
