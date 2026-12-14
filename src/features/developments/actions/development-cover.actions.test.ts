import { beforeEach, expect, it, vi } from "vitest";
import { activities, auditLogs, developments } from "@/db/schema";

const fixture = vi.hoisted(() => ({
  permissions: new Set<string>(),
  reads: [] as unknown[][],
  writes: [] as { kind: string; table: unknown; values?: unknown }[],
  stored: [] as string[],
  removed: [] as string[],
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

// The real image check runs: these tests send real PNG bytes.
const { saveDevelopmentCoverImage, removeDevelopmentCoverImage } =
  await import("./development-cover.actions");
const id = "00000000-0000-4000-8000-000000000001";
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const form = (image = new File([png], "cover.png", { type: "image/png" })) => {
  const data = new FormData();
  data.set("developmentId", id);
  data.set("image", image);
  return data;
};
const target = (coverImageStorageKey: string | null) => [
  { id, name: "Vista Hills", coverImageStorageKey },
];
const written = (table: unknown) => fixture.writes.filter((write) => write.table === table);

beforeEach(() => {
  fixture.permissions = new Set(["developments.update"]);
  fixture.reads = [];
  fixture.writes = [];
  fixture.stored = [];
  fixture.removed = [];
  fixture.failWrite = false;
});

it("refuses to save a cover photo without Change developments, and stores nothing", async () => {
  fixture.permissions.clear();
  await expect(saveDevelopmentCoverImage(form())).rejects.toThrow("Forbidden");
  expect(fixture.stored).toEqual([]);
  expect(fixture.writes).toEqual([]);
});

it("refuses a file that isn't a JPEG, PNG or WebP image", async () => {
  const result = await saveDevelopmentCoverImage(
    form(new File(["%PDF-1.7"], "cover.pdf", { type: "application/pdf" })),
  );
  expect(result).toEqual({ success: false, message: "Choose a JPEG, PNG or WebP image." });
  expect(fixture.stored).toEqual([]);
});

it("refuses a photo over 5 MB", async () => {
  const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "cover.png", { type: "image/png" });
  const result = await saveDevelopmentCoverImage(form(big));
  expect(result).toEqual({ success: false, message: "Photos must be 5 MB or smaller." });
  expect(fixture.stored).toEqual([]);
});

it("refuses a development outside the user's organization, and stores nothing", async () => {
  fixture.reads = [[]];
  const result = await saveDevelopmentCoverImage(form());
  expect(result).toEqual({ success: false, message: "Couldn't find that development." });
  expect(fixture.stored).toEqual([]);
  expect(fixture.writes).toEqual([]);
});

it("saves a first cover photo and records it", async () => {
  fixture.reads = [target(null)];
  const result = await saveDevelopmentCoverImage(form());
  expect(result).toEqual({ success: true, message: "Cover photo saved." });
  expect(fixture.stored).toEqual([
    expect.stringMatching(`^org/developments/${id}/cover/.+\\.png$`),
  ]);
  expect(written(developments)[0].values).toMatchObject({
    coverImageStorageKey: fixture.stored[0],
    coverImageMimeType: "image/png",
  });
  expect(written(activities)[0].values).toMatchObject({
    activityType: "development.cover_image_added",
  });
  expect(written(auditLogs)[0].values).toMatchObject({
    entityId: id,
    oldValues: { coverImageStorageKey: null },
    newValues: { coverImageStorageKey: fixture.stored[0], mimeType: "image/png" },
  });
  expect(fixture.removed).toEqual([]);
});

it("removes the old stored photo when a cover photo is replaced", async () => {
  // The development, then its photo read again under the lock.
  fixture.reads = [target("old-key"), [{ key: "old-key" }]];
  await saveDevelopmentCoverImage(form());
  expect(written(activities)[0].values).toMatchObject({
    activityType: "development.cover_image_replaced",
  });
  expect(fixture.removed).toEqual(["old-key"]);
});

it("replaces the photo another upload saved meanwhile, so none is left behind", async () => {
  // Read before the upload: old-key. Under the lock, another upload's photo is there.
  fixture.reads = [target("old-key"), [{ key: "other-upload-key" }]];
  await saveDevelopmentCoverImage(form());
  expect(fixture.removed).toEqual(["other-upload-key"]);
  expect(written(auditLogs)[0].values).toMatchObject({
    oldValues: { coverImageStorageKey: "other-upload-key" },
  });
});

it("removes the newly stored photo and keeps the old one when the database write fails", async () => {
  fixture.reads = [target("old-key")];
  fixture.failWrite = true;
  const result = await saveDevelopmentCoverImage(form());
  expect(result).toEqual({ success: false, message: "Couldn't save the cover photo." });
  expect(fixture.stored).toHaveLength(1);
  expect(fixture.removed).toEqual(fixture.stored);
});

it("refuses to remove a cover photo the development doesn't have", async () => {
  fixture.reads = [target(null)];
  const result = await removeDevelopmentCoverImage(id);
  expect(result).toEqual({
    success: false,
    message: "That development has no cover photo to remove.",
  });
  expect(fixture.writes).toEqual([]);
});

it("removes a cover photo, records it, and deletes the stored file", async () => {
  fixture.reads = [target("old-key")];
  expect(await removeDevelopmentCoverImage(id)).toEqual({
    success: true,
    message: "Cover photo removed.",
  });
  expect(written(auditLogs)[0].values).toMatchObject({
    oldValues: { coverImageStorageKey: "old-key" },
    newValues: { coverImageStorageKey: null },
  });
  expect(fixture.removed).toEqual(["old-key"]);
});

it("keeps the stored file when removing the cover photo hits a database error", async () => {
  fixture.reads = [target("old-key")];
  fixture.failWrite = true;
  const result = await removeDevelopmentCoverImage(id);
  expect(result).toEqual({ success: false, message: "Couldn't remove the cover photo." });
  expect(fixture.removed).toEqual([]);
});
