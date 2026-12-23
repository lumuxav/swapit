// Server-only integration boundary. Authenticate with the Data API before using any paid service.
import "server-only";
import { neon } from "@neondatabase/serverless";
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
const env = process.env;
const storage = !!(
  env.NEON_STORAGE_KEY_ID &&
  env.NEON_STORAGE_SECRET &&
  env.NEON_STORAGE_ENDPOINT?.startsWith("https://") &&
  env.NEON_STORAGE_REGION
);
const db = !!env.SWAPIT_SERVER_DATABASE_URL;
const privateReview =
  storage &&
  db &&
  !!env.CRON_SECRET &&
  env.SWAPIT_ENABLE_PRIVATE_REVIEW === "1" &&
  !!env.SWAPIT_REVIEWER_PUBLIC_IDS?.split(",").some((id) =>
    /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id.trim()),
  );
export const services = {
  photos: storage && db,
  push:
    db &&
    !!(
      env.WEB_PUSH_PRIVATE_KEY &&
      env.WEB_PUSH_PUBLIC_KEY &&
      env.WEB_PUSH_CONTACT
    ),
  review: privateReview,
  sms:
    db &&
    !!(
      env.TWILIO_ACCOUNT_SID &&
      env.TWILIO_AUTH_TOKEN &&
      env.TWILIO_VERIFY_SERVICE_SID
    ),
  value: db && !!(env.ANTHROPIC_API_KEY && env.ANTHROPIC_MODEL),
  verification: privateReview,
};
export function sqlClient() {
  return neon(env.SWAPIT_SERVER_DATABASE_URL!);
}
export const fail = (error: string, status = 400) =>
  Response.json(
    { error },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
export async function authorize(
  req: Request,
  service: keyof typeof services | "withdrawal",
  limit: number,
) {
  if (!(service === "withdrawal" ? services.photos : services[service]))
    return fail("This service isn't set up yet.", 503);
  const authorization = req.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return fail("Log in first.", 401);
  const url = env.NEXT_PUBLIC_NEON_DATA_API_URL?.trim().replace(/\/+$/, "");
  if (!url?.startsWith("https://")) return fail("Service unavailable.", 503);
  const response = await fetch(url + "/rpc/sw_service_member", {
    method: "POST",
    body: "{}",
    headers: { authorization, "content-type": "application/json" },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) return fail("Please sign in again.", 401);
  const member = (await response.json()) as {
    id: string;
    folder: string;
    high: boolean;
  } | null;
  if (!member?.id || !member.folder)
    return fail("Complete an active profile first.", 403);
  const sql = sqlClient();
  const rows = await sql`insert into public.provider_limits(member,service)
 select id,${service} from public.profiles where id=${member.id} and public_id=${member.folder} and status='active'
 on conflict(member,service) do update set uses=case when provider_limits.window_start<now()-interval '1 hour' then 1 else provider_limits.uses+1 end,
 window_start=case when provider_limits.window_start<now()-interval '1 hour' then now() else provider_limits.window_start end returning uses`;
  if (!rows.length || rows[0].uses > limit)
    return fail("Try again later.", 429);
  return member;
}
export function bucket() {
  return new S3Client({
    region: env.NEON_STORAGE_REGION!,
    endpoint: env.NEON_STORAGE_ENDPOINT!,
    forcePathStyle: true,
    credentials: {
      accessKeyId: env.NEON_STORAGE_KEY_ID!,
      secretAccessKey: env.NEON_STORAGE_SECRET!,
    },
  });
}
export function jpeg(raw: unknown) {
  if (
    typeof raw !== "string" ||
    raw.length > 120000 ||
    !/^data:image\/jpeg;base64,\/9j\/[a-z0-9+/]+=*$/i.test(raw)
  )
    throw Error("Invalid photo");
  const data = Buffer.from(raw.split(",")[1], "base64");
  if (
    data.length < 50 ||
    data.readUInt16BE(0) !== 0xffd8 ||
    data.readUInt16BE(data.length - 2) !== 0xffd9
  )
    throw Error("Invalid JPEG");
  return data;
}
export async function put(Bucket: string, Key: string, Body: Buffer) {
  await bucket().send(
    new PutObjectCommand({
      Bucket,
      Key,
      Body,
      ContentType: "image/jpeg",
      CacheControl: "private, no-store",
    }),
  );
}
export async function purge(prefix: string) {
  const store = bucket();
  const results = await Promise.allSettled(
    ["id", "selfie"].map((name) =>
      store.send(
        new DeleteObjectCommand({
          Bucket: "swapit-id-review",
          Key: prefix + "/" + name + ".jpg",
        }),
      ),
    ),
  );
  if (results.some((result) => result.status === "rejected"))
    throw Error("Cleanup failed.");
}
