import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

it("turns each miscellaneous fee percent into its peso amount, once", () => {
  const sql = readFileSync(resolve(__dirname, "0121_miscellaneous_fee_amounts.sql"), "utf8");
  // Unit types and their House improvement: the percent of the price, to the centavo.
  expect(sql).toContain(`round("price" * "miscellaneous_rate" / 100, 2)`);
  expect(sql).toContain(
    `round("house_improvement_price" * "house_improvement_miscellaneous_rate" / 100, 2)`,
  );
  // Only where no amount was set yet, so running it again changes nothing.
  expect(sql).toContain(`WHERE "miscellaneous_fee" IS NULL`);
  // Parking types: the same, and the old key is dropped so the next run skips them.
  expect(sql).toContain(`(t - 'miscellaneousRate')`);
  expect(sql).toContain(`WHERE t ? 'miscellaneousRate'`);
});
