import { describe, expect, it } from "vitest";
import { soldCount, soldStatuses } from "./sold-count";

describe("soldCount", () => {
  it("counts reserved units unless Won only is picked", () => {
    expect(soldStatuses(soldCount(undefined))).toEqual(["deposit_paid", "sold"]);
    expect(soldStatuses(soldCount("junk"))).toEqual(["deposit_paid", "sold"]);
    expect(soldStatuses(soldCount("won"))).toEqual(["sold"]);
  });
});
