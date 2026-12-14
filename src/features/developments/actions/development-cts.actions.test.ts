import { beforeEach, expect, it, vi } from "vitest";
import { auditLogs, developments } from "@/db/schema";

const fixture = vi.hoisted(() => ({
  permissions: new Set<string>(),
  reads: [] as unknown[][],
  writes: [] as { kind: string; table: unknown; values?: unknown }[],
  stored: [] as string[],
  removed: [] as string[],
  templateProblem: null as string | null,
  failWrite: false,
}));
vi.mock("@/lib/permissions/authorization", () => ({
  requirePermission: async (permission: string) => {
    if (!fixture.permissions.has(permission)) throw new Error("Forbidden");
    return { userId: "user", organizationId: "org", permissions: fixture.permissions };
  },
}));
vi.mock("@/lib/storage/document-storage", () => ({
  getDocumentStorage: () => ({
    put: async (key: string) => void fixture.stored.push(key),
    remove: async (key: string) => void fixture.removed.push(key),
  }),
}));
vi.mock("@/features/deals/lib/cts", () => ({ ctsTemplateError: () => fixture.templateProblem }));
vi.mock("@/lib/logger", () => ({ logError: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/db", () => {
  const read = () => {
    const rows = fixture.reads.shift() ?? [];
    const chain = Object.assign(Promise.resolve(rows), {} as Record<string, unknown>);
    for (const key of ["from", "where", "for", "limit"]) chain[key] = () => chain;
    return chain;
  };
  const db = {
    select: read,
    update: (table: unknown) => ({
      set: (values: unknown) => ({
        where: async () => void fixture.writes.push({ kind: "update", table, values }),
      }),
    }),
    insert: (table: unknown) => ({
      values: async (values: unknown) =>
        void fixture.writes.push({ kind: "insert", table, values }),
    }),
    transaction: async (work: (t: unknown) => unknown) => {
      if (fixture.failWrite) throw new Error("connection lost");
      return work(db);
    },
  };
  return { db };
});

const { saveCtsTemplate, removeCtsTemplate } = await import("./development-cts.actions");
const id = "00000000-0000-4000-8000-000000000001";
const form = (fields: { kind?: string; file?: File } = {}) => {
  const data = new FormData();
  data.set("developmentId", id);
  data.set("file", fields.file ?? new File(["PK"], "Unit CTS.docx"));
  if (fields.kind) data.set("kind", fields.kind);
  return data;
};
const written = (table: unknown) => fixture.writes.filter((write) => write.table === table);

beforeEach(() => {
  fixture.permissions = new Set(["developments.update"]);
  fixture.reads = [];
  fixture.writes = [];
  fixture.stored = [];
  fixture.removed = [];
  fixture.templateProblem = null;
  fixture.failWrite = false;
});

it("refuses to save a template without Change developments, and stores nothing", async () => {
  fixture.permissions.clear();
  await expect(saveCtsTemplate(form())).rejects.toThrow("Forbidden");
  expect(fixture.stored).toEqual([]);
  expect(fixture.writes).toEqual([]);
});

it("refuses an empty file", async () => {
  const result = await saveCtsTemplate(form({ file: new File([], "empty.docx") }));
  expect(result).toMatchObject({
    success: false,
    error: { message: "Choose a Word file (.docx)." },
  });
  expect(fixture.stored).toEqual([]);
});

it("refuses a template over 10 MB", async () => {
  const big = new File([new Uint8Array(10 * 1024 * 1024 + 1)], "big.docx");
  const result = await saveCtsTemplate(form({ file: big }));
  expect(result).toMatchObject({
    success: false,
    error: { message: "Templates must be 10 MB or smaller." },
  });
  expect(fixture.stored).toEqual([]);
});

it("refuses a template with broken fields and names them", async () => {
  fixture.templateProblem = "Fix these fields in the file: buyer_name.";
  const result = await saveCtsTemplate(form());
  expect(result).toMatchObject({
    success: false,
    error: { message: "Fix these fields in the file: buyer_name." },
  });
  expect(fixture.stored).toEqual([]);
});

it("refuses a development outside the user's organization, and stores nothing", async () => {
  fixture.reads = [[]];
  const result = await saveCtsTemplate(form());
  expect(result).toMatchObject({
    success: false,
    error: { code: "NOT_FOUND", message: "Couldn't find that development." },
  });
  expect(fixture.stored).toEqual([]);
  expect(fixture.writes).toEqual([]);
});

it("saves a CTS template, records it, and removes the file it replaced", async () => {
  fixture.reads = [[{ id, storageKey: "old-key" }], [{ storageKey: "old-key" }]];
  expect(await saveCtsTemplate(form())).toEqual({ success: true, data: undefined });
  expect(fixture.stored).toEqual([expect.stringMatching(`^org/developments/${id}/cts/.+\\.docx$`)]);
  expect(written(developments)[0].values).toMatchObject({
    ctsTemplateStorageKey: fixture.stored[0],
    ctsTemplateName: "Unit CTS.docx",
  });
  expect(written(auditLogs)[0].values).toMatchObject({
    entityId: id,
    oldValues: { ctsTemplateStorageKey: "old-key" },
    newValues: { ctsTemplateStorageKey: fixture.stored[0], ctsTemplateName: "Unit CTS.docx" },
  });
  expect(fixture.removed).toEqual(["old-key"]);
});

it("saves a Fit-Out Agreement into its own fields and folder", async () => {
  fixture.reads = [[{ id, storageKey: null }], [{ storageKey: null }]];
  await saveCtsTemplate(form({ kind: "fitOut" }));
  expect(fixture.stored).toEqual([expect.stringContaining("/fit-out/")]);
  expect(written(developments)[0].values).toMatchObject({
    fitOutTemplateStorageKey: fixture.stored[0],
    fitOutTemplateName: "Unit CTS.docx",
  });
  expect(fixture.removed).toEqual([]);
});

it("removes the newly stored file and keeps the old one when the database write fails", async () => {
  fixture.reads = [[{ id, storageKey: "old-key" }]];
  fixture.failWrite = true;
  const result = await saveCtsTemplate(form());
  expect(result).toMatchObject({
    success: false,
    error: { message: "Couldn't save the template." },
  });
  expect(fixture.stored).toHaveLength(1);
  expect(fixture.removed).toEqual(fixture.stored);
});

it("refuses to remove a template the development doesn't have", async () => {
  fixture.reads = [[{ id, storageKey: null }]];
  const result = await removeCtsTemplate(id);
  expect(result).toMatchObject({
    success: false,
    error: { code: "NOT_FOUND", message: "There's no template to remove." },
  });
  expect(fixture.writes).toEqual([]);
});

it("removes a Fit-Out Agreement, records it, and deletes the stored file", async () => {
  fixture.reads = [[{ id, storageKey: "old-key" }]];
  expect(await removeCtsTemplate(id, "fitOut")).toEqual({ success: true, data: undefined });
  expect(written(developments)[0].values).toMatchObject({
    fitOutTemplateStorageKey: null,
    fitOutTemplateName: null,
  });
  expect(written(auditLogs)[0].values).toMatchObject({
    oldValues: { fitOutTemplateStorageKey: "old-key" },
    newValues: { fitOutTemplateStorageKey: null },
  });
  expect(fixture.removed).toEqual(["old-key"]);
});

it("keeps the stored file when removing a template hits a database error", async () => {
  fixture.reads = [[{ id, storageKey: "old-key" }]];
  fixture.failWrite = true;
  const result = await removeCtsTemplate(id);
  expect(result).toMatchObject({
    success: false,
    error: { message: "Couldn't remove the template." },
  });
  expect(fixture.removed).toEqual([]);
});
