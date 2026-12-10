import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

it("capitalizes the applicant's names on each bill, only where needed, so it can run again", () => {
  const sql = readFileSync(resolve(__dirname, "0115_applicant_names_upper.sql"), "utf8");
  for (const key of ["lastName", "firstName", "middleName"]) {
    expect(sql).toContain(`'${key}', upper("applicant_details"->>'${key}')`);
    expect(sql).toContain(
      `"applicant_details"->>'${key}' IS DISTINCT FROM upper("applicant_details"->>'${key}')`,
    );
  }
  // Keys a bill never had stay out, rather than saved as null.
  expect(sql).toContain("jsonb_strip_nulls");
});
