import { expect, it, vi } from "vitest";
import { dealAgents } from "@/db/schema";
import { openDealForApprovedContact } from "./open-deal";

vi.mock("@/db", () => ({ db: {} }));
vi.mock("@/lib/record-codes", () => ({ nextRecordCode: async () => "OPP-1" }));
vi.mock("@/lib/permissions/active-assignees", () => ({
  lockActiveAssignees: async () => undefined,
}));

it("refuses a contact outside the caller's organization and writes nothing", async () => {
  // Reads in order: existing deal (none), first stage, the contact (not found in this organization).
  const reads = [[], [{ id: "stage", defaultProbability: 10 }], []];
  const chain = {
    from: () => chain,
    innerJoin: () => chain,
    where: () => chain,
    orderBy: () => chain,
    limit: async () => reads.shift(),
  };
  const insert = vi.fn();
  const tx = { select: () => chain, insert } as unknown as Parameters<
    typeof openDealForApprovedContact
  >[0];

  const result = await openDealForApprovedContact(
    tx,
    { organizationId: "org", userId: "admin" } as Parameters<typeof openDealForApprovedContact>[1],
    { contactId: "foreign", contactName: "Ana", agentUserId: null },
  );
  expect(result.success).toBe(false);
  expect(insert).not.toHaveBeenCalled();
});

it("lists the new lead's agent under Assigned to", async () => {
  // Reads in order: existing deal (none), first stage, the contact (no preferred development).
  const reads = [
    [],
    [{ id: "stage", name: "Leads", defaultProbability: 10 }],
    [{ brokerUserId: null, preferredDevelopmentId: null }],
  ];
  const chain = {
    from: () => chain,
    innerJoin: () => chain,
    where: () => chain,
    orderBy: () => chain,
    limit: async () => reads.shift(),
  };
  const written: { table: unknown; values: unknown }[] = [];
  const insert = (table: unknown) => {
    const step = {
      values: (values: unknown) => {
        written.push({ table, values });
        return step;
      },
      returning: async () => [{ id: "deal" }],
      onConflictDoNothing: async () => undefined,
      then: (resolve: (value: unknown) => void) => resolve(undefined),
    };
    return step;
  };
  const tx = { select: () => chain, insert } as unknown as Parameters<
    typeof openDealForApprovedContact
  >[0];

  const result = await openDealForApprovedContact(
    tx,
    { organizationId: "org", userId: "admin" } as Parameters<typeof openDealForApprovedContact>[1],
    { contactId: "contact", contactName: "Ana", agentUserId: "agent" },
  );
  expect(result.success).toBe(true);
  expect(written.find((write) => write.table === dealAgents)?.values).toEqual({
    dealId: "deal",
    userId: "agent",
    role: "primary",
  });
});
