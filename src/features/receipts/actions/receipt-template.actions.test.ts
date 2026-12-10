import { expect, it, vi } from "vitest";

const fixture = vi.hoisted(() => ({
  locked: "",
  removed: [] as string[],
  lockedReads: 0,
  outsideReads: 0,
}));
vi.mock("@/lib/permissions/authorization", () => ({
  requirePermission: async () => ({ userId: "user", organizationId: "org" }),
}));
vi.mock("@/lib/storage/document-storage", () => ({
  getDocumentStorage: () => ({
    put: async () => undefined,
    remove: async (key: string) => void fixture.removed.push(key),
  }),
}));
vi.mock("@/features/deals/lib/cts", () => ({ ctsTemplateError: () => null }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/lib/logger", () => ({ logError: vi.fn() }));
vi.mock("@/db", () => {
  const read = (rows: unknown[]) => {
    const chain = {
      from: () => chain,
      where: () => chain,
      limit: async () => (fixture.outsideReads++, rows),
      for: async () => (fixture.lockedReads++, rows),
    };
    return chain;
  };
  const tx = {
    select: () => read([{ storageKey: fixture.locked }]),
    update: () => ({ set: () => ({ where: async () => undefined }) }),
    insert: () => ({ values: async () => undefined }),
  };
  return {
    db: {
      // Outside the save, another upload has already replaced the file: a stale key.
      select: () => read([{ storageKey: "stale-key" }]),
      transaction: async (work: (t: typeof tx) => unknown) => work(tx),
    },
  };
});

const { saveArTemplate } = await import("./receipt-template.actions");

it("removes the file it replaced, read under a lock during the save", async () => {
  fixture.locked = "replaced-key";
  const form = new FormData();
  form.set("file", new File(["docx"], "AR.docx"));
  expect((await saveArTemplate(form)).success).toBe(true);
  expect(fixture.lockedReads).toBe(1);
  expect(fixture.removed).toEqual(["replaced-key"]);
});
