import { expect, it, beforeAll, afterAll, beforeEach, vi } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { setup, id } from "../scripts/fixture.mjs";

const mock = vi.hoisted(() => ({ sql: vi.fn(), send: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("@neondatabase/serverless", () => ({ neon: () => mock.sql }));
vi.mock("@aws-sdk/client-s3", async (importOriginal) => {
  const sdk = await importOriginal<typeof import("@aws-sdk/client-s3")>();
  return {
    ...sdk,
    S3Client: class {
      send = mock.send;
    },
  };
});

let db: PGlite;
let submit: typeof import("../app/api/verification/route").POST;
let withdraw: typeof import("../app/api/verification/route").DELETE;
let clean: typeof import("../app/api/cleanup/route").GET;
let actor = 1;
let failUpload = false,
  failRemoval = false;
const objects = new Set<string>();
const root = "https://example.invalid/";
const jpeg =
  "data:image/jpeg;base64," +
  Buffer.concat([
    Buffer.from([255, 216, 255]),
    Buffer.alloc(60),
    Buffer.from([255, 217]),
  ]).toString("base64");
const request = (body: unknown = {}, token = "demo", method = "POST") =>
  new Request(root, {
    method,
    headers: token ? { authorization: "Bearer " + token } : {},
    body: method === "GET" ? undefined : JSON.stringify(body),
  });
const payload = { id: jpeg, selfie: jpeg, level: 3, consent: true };
const rows = async () =>
  (
    await db.query(
      "select member,level,expires_at>now() as pending from public.verification_requests",
    )
  ).rows;

beforeAll(async () => {
  db = await setup();
  for (const [k, v] of Object.entries({
    NEXT_PUBLIC_NEON_DATA_API_URL: root,
    SWAPIT_SERVER_DATABASE_URL: "local",
    NEON_STORAGE_KEY_ID: "test",
    NEON_STORAGE_SECRET: "test",
    NEON_STORAGE_REGION: "test",
    NEON_STORAGE_ENDPOINT: root,
    CRON_SECRET: "test-cron",
    SWAPIT_ENABLE_PRIVATE_REVIEW: "1",
  }))
    vi.stubEnv(k, v);
  mock.sql.mockImplementation(
    async (parts: TemplateStringsArray, ...params: unknown[]) => {
      const sql = parts.reduce((prev, part, i) => prev + "$" + i + part);
      return (await db.query(sql, params)).rows;
    },
  );
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url, options) => {
      if (options.headers.authorization !== "Bearer demo")
        return new Response(null, { status: 401 });
      const result = await db.query(
        "select id,public_id as folder, exists(select 1 from items where owner_id=p.id and status='open' and est_value_ugx>300000) as high from profiles p where id=$1 and status='active' and accepted_at is not null",
        [id(actor)],
      );
      return Response.json(result.rows[0] || null);
    }),
  );
  mock.send.mockImplementation(async (cmd) => {
    const { Bucket, Key, CacheControl } = cmd.input;
    if (Bucket !== "swapit-id-review") throw Error("Unexpected bucket");
    if (cmd.constructor.name === "PutObjectCommand") {
      expect(CacheControl).toBe("private, no-store");
      if (failUpload && Key.endsWith("selfie.jpg"))
        throw Error("Storage unavailable");
      objects.add(Key);
    } else if (cmd.constructor.name === "DeleteObjectCommand") {
      if (failRemoval && Key.endsWith("id.jpg"))
        throw Error("Deletion unavailable");
      objects.delete(Key);
    } else return { Contents: [] };
  });
  const routes = await import("../app/api/verification/route");
  submit = routes.POST;
  withdraw = routes.DELETE;
  clean = (await import("../app/api/cleanup/route")).GET;
}, 30000);
beforeEach(async () => {
  actor = 1;
  failUpload = false;
  failRemoval = false;
  objects.clear();
  await db.exec("truncate verification_requests,provider_limits");
});
afterAll(async () => {
  await db?.close();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("rejects unauthenticated submissions, missing consent, a missing selfie and low values", async () => {
  expect((await submit(request(payload, ""))).status).toBe(401);
  expect((await submit(request({ ...payload, consent: false }))).status).toBe(
    400,
  );
  expect((await submit(request({ ...payload, selfie: null }))).status).toBe(
    400,
  );
  await db.query("update items set est_value_ugx=300000 where owner_id=$1", [
    id(2),
  ]);
  actor = 2;
  expect((await submit(request(payload))).status).toBe(403);
  expect(objects.size).toBe(0);
  expect(await rows()).toEqual([]);
});
it("keeps photos private, rejects duplicate requests and restricts withdrawal to the submitting member", async () => {
  expect((await submit(request(payload))).status).toBe(200);
  expect(objects.size).toBe(2);
  expect(await rows()).toEqual([{ member: id(1), level: 3, pending: true }]);
  expect((await submit(request(payload))).status).toBe(409);
  actor = 2;
  expect(
    (await withdraw(request({ member: id(1) }, "demo", "DELETE"))).status,
  ).toBe(404);
  expect(objects.size).toBe(2);
  actor = 1;
  expect(await (await withdraw(request({}, "demo", "DELETE"))).json()).toEqual({
    removed: true,
  });
  expect(objects.size).toBe(0);
  expect(await rows()).toEqual([]);
});
it("cleans up a failed second upload without leaving a pending review", async () => {
  failUpload = true;
  expect((await submit(request(payload))).status).toBe(503);
  expect(objects.size).toBe(0);
  expect(await rows()).toEqual([]);
});
it("expires a withdrawal before removal and retries failed cleanup with the scheduled job", async () => {
  expect((await submit(request(payload))).status).toBe(200);
  failRemoval = true;
  expect((await withdraw(request({}, "demo", "DELETE"))).status).toBe(202);
  expect(objects.size).toBe(1);
  expect(await rows()).toEqual([{ member: id(1), level: 3, pending: false }]);
  await db.exec(
    "update verification_requests set created_at=now()-interval '1 hour'",
  );
  expect((await clean(request({}, "bad", "GET"))).status).toBe(401);
  expect((await clean(request({}, "test-cron", "GET"))).status).toBe(503);
  failRemoval = false;
  expect((await clean(request({}, "test-cron", "GET"))).status).toBe(200);
  expect(await rows()).toEqual([]);
  expect(objects.size).toBe(0);
});
it("stores only an ID for level two and preserves a live review during cleanup", async () => {
  expect((await submit(request({ ...payload, level: 2 }))).status).toBe(200);
  expect(objects.size).toBe(1);
  expect((await clean(request({}, "test-cron", "GET"))).status).toBe(200);
  expect(objects.size).toBe(1);
  await db.exec(
    "update verification_requests set created_at=now()-interval '7 days', expires_at=now()-interval '1 day'",
  );
  expect((await clean(request({}, "test-cron", "GET"))).status).toBe(200);
  expect(objects.size).toBe(0);
  expect(await rows()).toEqual([]);
});
