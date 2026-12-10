import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

it("capitalizes the names saved on older ARs, only where needed, so it can run again", () => {
  const sql = readFileSync(resolve(__dirname, "0117_receipt_names_upper.sql"), "utf8");
  for (const field of ["buyer_name", "received_by"]) {
    expect(sql).toContain(`'${field}', upper("fields"->>'${field}')`);
    expect(sql).toContain(`"fields"->>'${field}' IS DISTINCT FROM upper("fields"->>'${field}')`);
  }
  // A field an AR never had stays out, rather than saved as null.
  expect(sql).toContain("jsonb_strip_nulls");
});
