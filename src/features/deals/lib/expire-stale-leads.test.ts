import { beforeEach, expect, it, vi } from "vitest";

const fixture = vi.hoisted(() => ({
  stale: [] as Record<string, unknown>[],
  lostStages: [] as Record<string, unknown>[],
  reasons: [] as Record<string, unknown>[],
  contactArchived: true,
  writes: [] as { table: string; value: Record<string, unknown> }[],
  /** The conditions each read was filtered by, in order. */
  wheres: [] as unknown[],
}));

vi.mock("@/db/client", async () => {
  const { getTableName } = await import("drizzle-orm");
  const name = (table: unknown) => getTableName(table as Parameters<typeof getTableName>[0]);
  // Rows by the table read: the due leads, the Lost stages, the loss reasons.
  const rowsOf = (table: string) =>
    table === "deals"
      ? fixture.stale
      : table === "pipeline_stages"
        ? fixture.lostStages
        : fixture.reasons;
  const tx = {
    select: () => {
      let rows: unknown[] = [];
      const query = {
        from: (table: unknown) => ((rows = rowsOf(name(table))), query),
        innerJoin: () => query,
        where: (condition: unknown) => (fixture.wheres.push(condition), query),
        limit: () => query,
        for: async () => rows,
        then: (resolve: (rows: unknown[]) => unknown) => Promise.resolve(rows).then(resolve),
      };
      return query;
    },
    update: (table: unknown) => ({
      set: (value: Record<string, unknown>) => {
        fixture.writes.push({ table: name(table), value });
        const where = Object.assign(Promise.resolve(), {
          returning: async () => (fixture.contactArchived ? [{ id: "contact" }] : []),
        });
        return { where: () => where };
      },
    }),
    insert: (table: unknown) => ({
      values: async (value: Record<string, unknown>) =>
        void fixture.writes.push({ table: name(table), value }),
    }),
  };
  return { db: { transaction: async (work: (t: typeof tx) => unknown) => work(tx) } };
});

const { expireStaleLeads } = await import("./expire-stale-leads");

beforeEach(() => {
  fixture.stale = [
    { dealId: "deal", organizationId: "org", stageId: "leads", contactId: "contact", title: "Ana" },
  ];
  fixture.lostStages = [{ id: "lost", organizationId: "org" }];
  fixture.reasons = [{ id: "unresponsive", organizationId: "org" }];
  fixture.contactArchived = true;
  fixture.writes = [];
  fixture.wheres = [];
});

const tables = () => fixture.writes.map((w) => w.table);

it("closes the lead as lost in the organization's Lost stage and archives its contact", async () => {
  expect(await expireStaleLeads()).toBe(1);
  expect(fixture.writes[0]).toMatchObject({
    table: "deals",
    value: { stageId: "lost", status: "lost", lostReasonId: "unresponsive" },
  });
  expect(tables()).toEqual([
    "deals",
    "deal_stage_history",
    "activities",
    "contacts",
    "documents",
    "automation_enrollments",
    "audit_logs",
  ]);
});

it("keeps the documents and follow-ups of a contact still on another deal", async () => {
  fixture.contactArchived = false;
  await expireStaleLeads();
  expect(tables()).not.toContain("documents");
  expect(tables()).not.toContain("automation_enrollments");
});

it("never leaves an expired lead marked lost in the Leads stage", async () => {
  fixture.lostStages = [];
  await expireStaleLeads();
  expect(fixture.writes).toEqual([]);
});

it("does nothing when no lead is due", async () => {
  fixture.stale = [];
  expect(await expireStaleLeads()).toBe(0);
  expect(fixture.writes).toEqual([]);
});

it("files an expired lead without a loss reason when the organization has no matching one", async () => {
  fixture.reasons = [];
  await expireStaleLeads();
  expect(fixture.writes[0]?.value).toMatchObject({ lostReasonId: null });
});

it("keeps a lead open while it has an AR waiting to become a payment", async () => {
  const { PgDialect } = await import("drizzle-orm/pg-core");
  await expireStaleLeads();
  // The due-leads query leaves out leads with an unrecorded AR, as it does leads with payments.
  const text = new PgDialect().sqlToQuery(fixture.wheres[0] as never).sql;
  expect(text).toMatch(
    /from "acknowledgement_receipts" ar\s+where ar."deal_id" = "deals"."id" and ar."payment_id" is null/,
  );
});
