import { beforeEach, expect, it, vi } from "vitest";
import { saveDealForContact } from "./deal.actions";

const stageId = "12345678-1234-4234-8234-123456789abc";
const fixture = vi.hoisted(() => ({
  status: "open",
  earned: false,
  unitIds: [] as string[],
  /** The contact's preferred development, when the test gives one. */
  preferred: null as { id: string; name: string } | null,
  updates: [] as Record<string, unknown>[],
}));

// Selects in call order: the contact's deal, the contact, its preferred development (when set),
// then the locked deal inside the transaction.
function selects() {
  const rows = () => [
    [{ id: "deal", stageId: "12345678-1234-4234-8234-123456789abc", agentUserId: null }],
    [
      {
        firstName: "Maria",
        lastName: "Santos",
        preferredDevelopmentId: fixture.preferred?.id ?? null,
      },
    ],
    ...(fixture.preferred ? [[fixture.preferred]] : []),
    [
      {
        title: "MARIA SANTOS — Fairfield",
        dealType: "sale",
        developmentId: "fairfield",
        developmentName: "Fairfield",
        unitIds: fixture.unitIds,
        parkingSlotIds: [],
        amount: "5000000.00",
        expectedCommission: "150000.00",
        expectedCloseDate: null,
        status: fixture.status,
        earned: fixture.earned,
      },
    ],
  ];
  let index = 0;
  return () => {
    const result = rows()[index++] ?? [];
    const query = {
      from: () => query,
      innerJoin: () => query,
      where: () => query,
      orderBy: () => query,
      limit: () => query,
      for: async () => result,
      then: (resolve: (rows: unknown[]) => unknown) => Promise.resolve(result).then(resolve),
    };
    return query;
  };
}

vi.mock("@/db", () => {
  let select: ReturnType<typeof selects>;
  const update = () => ({
    set: (value: Record<string, unknown>) => {
      fixture.updates.push(value);
      return { where: async () => {} };
    },
  });
  return {
    db: {
      get select() {
        return select;
      },
      reset: () => (select = selects()),
      transaction: async (work: (tx: unknown) => Promise<unknown>) =>
        work({ select, update, insert: () => ({ values: async () => {} }) }),
    },
  };
});
vi.mock("@/lib/permissions/authorization", () => ({
  requirePermission: async () => ({
    organizationId: "organization",
    userId: "actor",
    roles: ["administrator"],
    permissions: new Set<string>(["deals.update", "deals.change_stage"]),
  }),
  canAccessResource: async () => true,
}));
vi.mock("@/lib/logger", () => ({ logError: vi.fn() }));
const moves = vi.hoisted(() => [] as { stageId: string }[]);
vi.mock("../lib/apply-stage-change", () => ({
  applyStageChange: async (_: unknown, input: { stageId: string }) => {
    moves.push(input);
    return { success: true, data: { id: "deal" } };
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

beforeEach(async () => {
  fixture.updates = [];
  fixture.earned = false;
  fixture.unitIds = [];
  moves.length = 0;
  fixture.preferred = null;
  const { db } = (await import("@/db")) as unknown as { db: { reset: () => void } };
  db.reset();
});

const input = {
  dealType: "sale" as const,
  stageId,
  amount: "6000000",
  expectedCommission: "1",
  expectedCloseDate: "",
};

it("saves the amount and commission from the contact form on an open deal", async () => {
  fixture.status = "open";
  expect((await saveDealForContact("contact", null, input)).success).toBe(true);
  expect(fixture.updates[0]).toMatchObject({ amount: "6000000.00", expectedCommission: "1.00" });
});

it("keeps a won deal's settled amount and commission", async () => {
  fixture.status = "won";
  expect((await saveDealForContact("contact", null, input)).success).toBe(true);
  expect(fixture.updates[0]).toMatchObject({
    amount: "5000000.00",
    expectedCommission: "150000.00",
  });
});

it("keeps the commission from the first win while a won deal is reopened", async () => {
  fixture.status = "open";
  fixture.earned = true;
  expect((await saveDealForContact("contact", null, input)).success).toBe(true);
  expect(fixture.updates[0]).toMatchObject({
    amount: "6000000.00",
    expectedCommission: "150000.00",
  });
});

it("keeps the development of an opportunity holding units when the contact prefers another", async () => {
  fixture.status = "open";
  fixture.unitIds = ["unit-2a"];
  fixture.preferred = { id: "green-plains", name: "Green Plains" };
  expect((await saveDealForContact("contact", null, input)).success).toBe(true);
  expect(fixture.updates[0]).toMatchObject({
    developmentId: "fairfield",
    title: "SANTOS, MARIA — Fairfield",
  });
});

it("keeps a won sale's development when the contact's preference is cleared", async () => {
  fixture.status = "won";
  expect((await saveDealForContact("contact", null, input)).success).toBe(true);
  expect(fixture.updates[0]).toMatchObject({ developmentId: "fairfield" });
});

it("follows the contact's preferred development while the opportunity holds nothing", async () => {
  fixture.status = "open";
  fixture.preferred = { id: "green-plains", name: "Green Plains" };
  expect((await saveDealForContact("contact", null, input)).success).toBe(true);
  expect(fixture.updates[0]).toMatchObject({ developmentId: "green-plains" });
});

// The opportunity is in `stageId` now; the form may have been opened in another stage.
const reservation = "12345678-1234-4234-8234-000000000003";
const leads = "12345678-1234-4234-8234-000000000001";

it("doesn't move back an opportunity that moved since the form opened", async () => {
  fixture.status = "open";
  const result = await saveDealForContact("contact", null, {
    ...input,
    stageId: leads,
    openedStageId: leads,
  });
  expect(result.success).toBe(true);
  expect(moves).toEqual([]);
});

it("refuses a stage picked in a form opened before the opportunity moved", async () => {
  fixture.status = "open";
  const result = await saveDealForContact("contact", null, {
    ...input,
    stageId: reservation,
    openedStageId: leads,
  });
  expect(!result.success && result.error.message).toBe(
    "Its stage moved since you opened the form. Refresh and pick the stage again.",
  );
  expect(moves).toEqual([]);
});

it("moves the opportunity to the stage picked in the form", async () => {
  fixture.status = "open";
  const result = await saveDealForContact("contact", null, {
    ...input,
    stageId: reservation,
    openedStageId: stageId,
  });
  expect(result.success).toBe(true);
  expect(moves).toEqual([expect.objectContaining({ stageId: reservation })]);
});
