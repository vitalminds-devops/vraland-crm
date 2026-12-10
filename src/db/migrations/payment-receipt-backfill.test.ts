import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, it } from "vitest";

it("links each AR's own payment, only where not linked yet, so it can run again", () => {
  const sql = readFileSync(resolve(__dirname, "0108_payment_receipt_backfill.sql"), "utf8");
  expect(sql).toContain(`ar."payment_id" = p."id" AND p."receipt_id" IS NULL`);
  expect(sql).toContain(`SET "receipt_id" = ar."id"`);
});
