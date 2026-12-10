import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

it("capitalizes users' names and sign-in names, only where needed, so it can run again", () => {
  const sql = readFileSync(resolve(__dirname, "0113_user_names_upper.sql"), "utf8");
  for (const column of ["first_name", "last_name", "name"]) {
    expect(sql).toContain(`"${column}" = upper("${column}")`);
    expect(sql).toContain(`"${column}" IS DISTINCT FROM upper("${column}")`);
  }
});
