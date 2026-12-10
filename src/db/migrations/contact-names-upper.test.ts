import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

it("capitalizes every contact and spouse name, only where needed, so it can run again", () => {
  const sql = readFileSync(resolve(__dirname, "0112_contact_names_upper.sql"), "utf8");
  for (const column of ["first_name", "middle_name", "last_name"])
    for (const name of [column, `spouse_${column}`]) {
      expect(sql).toContain(`"${name}" = upper("${name}")`);
      expect(sql).toContain(`"${name}" IS DISTINCT FROM upper("${name}")`);
    }
});
