import { expect, it } from "vitest";
import { dealCommissions } from "@/db/schema";
import { commissionOwner, moveCommissions } from "./move-commissions";

const from = { agentUserId: "agent-a", brokerUserId: "broker-b" };

it("gives the seller's share to the new agent and the broker's to the new broker", () => {
  const to = { agentUserId: "agent-c", brokerUserId: "broker-d" };
  expect(commissionOwner("agent-a", from, to)).toBe("agent-c");
  expect(commissionOwner("broker-b", from, to)).toBe("broker-d");
  expect(commissionOwner("team-lead", from, to)).toBe("team-lead");
});

it("drops the broker's share when the new agent is their own broker, or has none", () => {
  expect(commissionOwner("broker-b", from, { agentUserId: "c", brokerUserId: "c" })).toBeNull();
  expect(commissionOwner("broker-b", from, { agentUserId: "c", brokerUserId: null })).toBeNull();
});

it("re-adds swapped shares instead of updating them, so the old agent can become the broker", async () => {
  // Won with agent A and broker B, reassigned to C whose broker is A.
  const rows = [
    { id: "1", dealId: "deal", userId: "agent-a", roleName: "Agent", rate: "3.00" },
    { id: "2", dealId: "deal", userId: "broker-b", roleName: "Broker", rate: "1.00" },
  ];
  const writes: { kind: string; table: unknown; values?: unknown }[] = [];
  const tx = {
    select: () => ({ from: () => ({ where: async () => rows }) }),
    delete: (table: unknown) => ({
      where: async () => void writes.push({ kind: "delete", table }),
    }),
    insert: (table: unknown) => ({
      values: async (values: unknown) => void writes.push({ kind: "insert", table, values }),
    }),
  } as unknown as Parameters<typeof moveCommissions>[0];
  await moveCommissions(tx, "deal", from, { agentUserId: "agent-c", brokerUserId: "agent-a" });
  expect(writes).toEqual([
    { kind: "delete", table: dealCommissions },
    {
      kind: "insert",
      table: dealCommissions,
      values: [
        { ...rows[0], userId: "agent-c" },
        { ...rows[1], userId: "agent-a" },
      ],
    },
  ]);
});

it("writes nothing for an opportunity never won", async () => {
  const writes: string[] = [];
  const tx = {
    select: () => ({ from: () => ({ where: async () => [] }) }),
    delete: () => ({ where: async () => void writes.push("delete") }),
    insert: () => ({ values: async () => void writes.push("insert") }),
  } as unknown as Parameters<typeof moveCommissions>[0];
  await moveCommissions(tx, "deal", from, { agentUserId: "c", brokerUserId: "d" });
  expect(writes).toEqual([]);
});
