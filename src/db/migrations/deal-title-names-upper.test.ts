import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

it("capitalizes only a title's own contact name, keeping the development part", () => {
  const sql = readFileSync(resolve(__dirname, "0116_deal_title_names_upper.sql"), "utf8");
  // The name before " — " in capitals, the rest kept as it was.
  expect(sql).toContain(`upper(split_part(d."title", ' — ', 1))`);
  expect(sql).toContain(`substring(d."title" from length(split_part(d."title", ' — ', 1)) + 1)`);
  // Only where it is the primary contact's name, and only once.
  expect(sql).toContain(`dc."is_primary"`);
  expect(sql).toContain(`IS DISTINCT FROM upper(split_part(d."title", ' — ', 1))`);
});
