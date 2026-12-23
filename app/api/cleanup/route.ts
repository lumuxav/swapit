import { sqlClient, purge, fail, bucket, services } from "@/lib/services";
import { ListObjectsV2Command, DeleteObjectCommand } from "@aws-sdk/client-s3";
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  if (!services.photos && !process.env.CRON_SECRET)
    return Response.json({ enabled: false });
  if (
    !process.env.CRON_SECRET ||
    req.headers.get("authorization") !== "Bearer " + process.env.CRON_SECRET
  )
    return fail("Unauthorized", 401);
  try {
    const sql = sqlClient(),
      storage = bucket();
    const expired =
      await sql`select object_prefix from public.verification_requests where expires_at<=now() order by expires_at`;
    for (const row of expired) {
      await purge(row.object_prefix);
      await sql`delete from public.verification_requests where object_prefix=${row.object_prefix}`;
    }
    // The owner may have deleted an account, which also removes its database record.
    let marker: string | undefined;
    do {
      const page = await storage.send(
        new ListObjectsV2Command({
          Bucket: "swapit-id-review",
          ContinuationToken: marker,
        }),
      );
      for (const file of page.Contents || []) {
        if (
          file.Key &&
          file.LastModified &&
          file.LastModified.getTime() <= Date.now() - 6 * 86400000
        ) {
          await storage.send(
            new DeleteObjectCommand({
              Bucket: "swapit-id-review",
              Key: file.Key,
            }),
          );
        }
      }
      marker = page.NextContinuationToken;
    } while (marker);
    return Response.json({ deleted: expired.length });
  } catch {
    return fail("Cleanup failed.", 503);
  }
}
