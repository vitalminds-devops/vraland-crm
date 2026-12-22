import { describe, expect, it } from "vitest";

import { commissionSplit } from "./commission-split";

const roleRates = new Map<string, number | null>([
  ["agent", 3],
  ["broker", 5],
]);
const links = [{ roleId: "agent", parentRoleId: "broker", sellerRate: 2, parentRate: 1 }];

describe("commissionSplit", () => {
  it("splits an agent's sale with their broker through the link", () => {
    expect(
      commissionSplit({
        base: 2_300_000,
        sellerRoleIds: ["agent"],
        brokerRoleIds: ["broker"],
        roleRates,
        links,
      }),
    ).toEqual([
      { recipient: "seller", roleId: "agent", rate: 2, amount: 46_000 },
      { recipient: "broker", roleId: "broker", rate: 1, amount: 23_000 },
    ]);
  });

  it("pays the role's own rate when there is no broker", () => {
    expect(
      commissionSplit({
        base: 2_300_000,
        sellerRoleIds: ["agent"],
        brokerRoleIds: [],
        roleRates,
        links,
      }),
    ).toEqual([{ recipient: "seller", roleId: "agent", rate: 3, amount: 69_000 }]);
  });

  it("pays a seller under a broker their own role's rate when their roles are not linked", () => {
    // Any role can be an Agent; without a link to the broker's role, the seller's own rate applies
    // and the broker earns nothing from the sale.
    for (const brokerRoleIds of [["other"], []])
      expect(
        commissionSplit({ base: 1_000, sellerRoleIds: ["agent"], brokerRoleIds, roleRates, links }),
      ).toEqual(
        commissionSplit({
          base: 1_000,
          sellerRoleIds: ["agent"],
          brokerRoleIds: [],
          roleRates,
          links: [],
        }),
      );
    expect(
      commissionSplit({
        base: 1_000,
        sellerRoleIds: ["agent"],
        brokerRoleIds: ["other"],
        roleRates,
        links,
      }).map((share) => share.recipient),
    ).toEqual(["seller"]);
  });

  it("pays nothing when no rate is set", () => {
    expect(
      commissionSplit({
        base: 1_000,
        sellerRoleIds: ["viewer"],
        brokerRoleIds: [],
        roleRates,
        links,
      }),
    ).toEqual([]);
  });

  it("rounds to centavos", () => {
    expect(
      commissionSplit({
        base: 1_234.56,
        sellerRoleIds: ["agent"],
        brokerRoleIds: [],
        roleRates: new Map([["agent", 2.5]]),
        links: [],
      })[0].amount,
    ).toBe(30.86);
  });

  it("pays a seller with no broker a role that has a rate above 0%", () => {
    const rates = new Map<string, number | null>([
      ["viewer", 0],
      ["unset", null],
      ["agent", 3],
    ]);
    expect(
      commissionSplit({
        base: 1_000_000,
        sellerRoleIds: ["viewer", "unset", "agent"],
        brokerRoleIds: [],
        roleRates: rates,
        links,
      }),
    ).toEqual([{ recipient: "seller", roleId: "agent", rate: 3, amount: 30_000 }]);
  });

  it("pays a seller with two paying roles their highest rate, whatever order the roles come in", () => {
    const rates = new Map<string, number | null>([
      ["agent", 3],
      ["broker", 5],
    ]);
    for (const sellerRoleIds of [
      ["agent", "broker"],
      ["broker", "agent"],
    ])
      expect(
        commissionSplit({
          base: 100_000,
          sellerRoleIds,
          brokerRoleIds: [],
          roleRates: rates,
          links: [],
        }),
      ).toEqual([{ recipient: "seller", roleId: "broker", rate: 5, amount: 5_000 }]);
  });

  it("takes the link paying the seller most when several match, whatever their order", () => {
    const two = [
      { roleId: "agent", parentRoleId: "broker", sellerRate: 2, parentRate: 1 },
      { roleId: "senior", parentRoleId: "broker", sellerRate: 3, parentRate: 1 },
    ];
    for (const options of [two, [...two].reverse()])
      expect(
        commissionSplit({
          base: 100_000,
          sellerRoleIds: ["agent", "senior"],
          brokerRoleIds: ["broker"],
          roleRates: new Map(),
          links: options,
        }).map((share) => [share.roleId, share.rate]),
      ).toEqual([
        ["senior", 3],
        ["broker", 1],
      ]);
  });
});
