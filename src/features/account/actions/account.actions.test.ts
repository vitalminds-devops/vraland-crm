import { PgDialect } from "drizzle-orm/pg-core";
import type { SQL } from "drizzle-orm";
import { beforeEach, expect, it, vi } from "vitest";
import { auditLogs, authUser, users } from "@/db/schema";

const fixture = vi.hoisted(() => ({
  reads: [] as unknown[][],
  writes: [] as { kind: string; table: unknown; values?: unknown; where?: unknown }[],
  failTransaction: false,
  upload: null as unknown,
  stored: [] as string[],
  removed: [] as string[],
}));
vi.mock("@/lib/permissions/authorization", () => ({
  requireAuthorizationContext: async () => ({
    userId: "00000000-0000-4000-8000-0000000000aa",
    authUserId: "auth-aa",
    organizationId: "org",
  }),
}));
vi.mock("@/lib/storage/image-uploads", () => ({
  checkImageUpload: async () => fixture.upload,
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
    for (const key of ["from", "where", "limit"]) chain[key] = () => chain;
    return chain;
  };
  const db = {
    select: read,
    update: (table: unknown) => ({
      set: (values: unknown) => ({
        where: async (where: unknown) =>
          void fixture.writes.push({ kind: "update", table, values, where }),
      }),
    }),
    insert: (table: unknown) => ({
      values: async (values: unknown) =>
        void fixture.writes.push({ kind: "insert", table, values }),
    }),
    transaction: async (work: (t: unknown) => unknown) => {
      if (fixture.failTransaction) throw new Error("connection lost");
      return work(db);
    },
  };
  return { db };
});

const { updateOwnProfile, updateOwnAvatar } = await import("./account.actions");
const me = "00000000-0000-4000-8000-0000000000aa";
const written = (table: unknown) => fixture.writes.filter((write) => write.table === table);
const whereParams = (where: unknown) => new PgDialect().sqlToQuery(where as SQL).params;
const photo = new File([new Uint8Array([1, 2, 3])], "me.png", { type: "image/png" });
const form = (entries: Record<string, string | File>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(entries)) data.set(key, value);
  return data;
};

beforeEach(() => {
  fixture.reads = [];
  fixture.writes = [];
  fixture.failTransaction = false;
  fixture.upload = null;
  fixture.stored = [];
  fixture.removed = [];
});

it("refuses a profile without a first name, and writes nothing", async () => {
  const result = await updateOwnProfile({ firstName: "  ", lastName: "Cruz", phone: "" });
  expect(result).toMatchObject({
    success: false,
    error: { message: "Review the highlighted fields." },
  });
  expect(fixture.writes).toEqual([]);
});

it("saves names in capitals on the user's own record and login name", async () => {
  fixture.reads = [[{ firstName: "ANA", lastName: "REYES", phone: "0917" }]];
  const result = await updateOwnProfile({ firstName: " Juan ", lastName: "dela Cruz", phone: "" });
  expect(result).toEqual({ success: true, data: undefined });

  const [profile] = written(users);
  expect(profile.values).toMatchObject({ firstName: "JUAN", lastName: "DELA CRUZ", phone: null });
  expect(whereParams(profile.where)).toEqual([me, "org"]);

  const [login] = written(authUser);
  expect(login.values).toMatchObject({ name: "JUAN DELA CRUZ" });
  expect(whereParams(login.where)).toEqual(["auth-aa", me]);
});

it("records the old and new profile in the audit log", async () => {
  fixture.reads = [[{ firstName: "ANA", lastName: "REYES", phone: "0917" }]];
  await updateOwnProfile({ firstName: "Ana", lastName: "Santos", phone: "0918" });
  expect(written(auditLogs)).toEqual([
    expect.objectContaining({
      values: {
        organizationId: "org",
        actorUserId: me,
        action: "update",
        entityType: "user_profile",
        entityId: me,
        // Only what changed: the first name stayed ANA.
        oldValues: { lastName: "REYES", phone: "0917" },
        newValues: { lastName: "SANTOS", phone: "0918" },
      },
    }),
  ]);
});

it("records nothing when a save changes nothing", async () => {
  fixture.reads = [[{ firstName: "ANA", lastName: "REYES", phone: "0917" }]];
  expect(
    (await updateOwnProfile({ firstName: "Ana", lastName: "Reyes", phone: "0917" })).success,
  ).toBe(true);
  expect(written(auditLogs)).toEqual([]);
});

it("fails plainly when the user's record is missing, and writes nothing", async () => {
  const result = await updateOwnProfile({ firstName: "Ana", lastName: "Reyes", phone: "" });
  expect(result).toMatchObject({
    success: false,
    error: { message: "Couldn't update your profile." },
  });
  expect(fixture.writes).toEqual([]);
});

it("fails plainly when the database errors on a profile update", async () => {
  fixture.failTransaction = true;
  const result = await updateOwnProfile({ firstName: "Ana", lastName: "Reyes", phone: "" });
  expect(result).toMatchObject({
    success: false,
    error: { message: "Couldn't update your profile." },
  });
});

it("refuses a rejected photo, and stores and writes nothing", async () => {
  fixture.upload = { ok: false, message: "Photos must be 5 MB or smaller." };
  const result = await updateOwnAvatar(form({ image: photo }));
  expect(result).toMatchObject({
    success: false,
    error: { message: "Photos must be 5 MB or smaller." },
  });
  expect(fixture.stored).toEqual([]);
  expect(fixture.writes).toEqual([]);
});

it("stores a new photo under the user's own folder and removes the old one", async () => {
  fixture.upload = { ok: true, file: photo, extension: "png" };
  fixture.reads = [[{ avatarUrl: "org/avatars/old.png" }]];
  const result = await updateOwnAvatar(form({ image: photo }));
  expect(result).toEqual({ success: true, data: undefined });

  expect(fixture.stored).toEqual([expect.stringMatching(`^org/avatars/${me}/.+\\.png$`)]);
  const [profile] = written(users);
  expect(profile.values).toMatchObject({ avatarUrl: fixture.stored[0] });
  expect(whereParams(profile.where)).toEqual([me, "org"]);
  expect(written(auditLogs)[0].values).toMatchObject({
    entityId: me,
    oldValues: { photo: "Had a photo" },
    newValues: { photo: "New photo uploaded" },
  });
  expect(fixture.removed).toEqual(["org/avatars/old.png"]);
});

it("removes the photo without uploading anything", async () => {
  fixture.reads = [[{ avatarUrl: null }]];
  const result = await updateOwnAvatar(form({ remove: "true" }));
  expect(result.success).toBe(true);
  expect(fixture.stored).toEqual([]);
  expect(written(users)[0].values).toMatchObject({ avatarUrl: null });
  expect(written(auditLogs)[0].values).toMatchObject({
    oldValues: { photo: "No photo" },
    newValues: { photo: "Removed" },
  });
  expect(fixture.removed).toEqual([]);
});

it("deletes the just-uploaded photo and fails plainly when the database errors", async () => {
  fixture.upload = { ok: true, file: photo, extension: "png" };
  fixture.failTransaction = true;
  const result = await updateOwnAvatar(form({ image: photo }));
  expect(result).toMatchObject({
    success: false,
    error: { message: "Couldn't save your photo." },
  });
  expect(fixture.removed).toEqual(fixture.stored);
  expect(fixture.removed).toHaveLength(1);
});
