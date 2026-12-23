import { authorize, fail, sqlClient, bucket, purge } from "@/lib/services";
import { GetObjectCommand } from "@aws-sdk/client-s3";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
export async function POST(req: Request) {
  try {
    const user = await authorize(req, "review", 80);
    if (user instanceof Response) return user;
    const allowed = process.env.SWAPIT_REVIEWER_PUBLIC_IDS?.split(",").map(
      (x) => x.trim(),
    );
    if (!allowed?.includes(user.folder))
      return fail("Reviewer access required.", 403);
    const { action, id } = await req.json();
    if (
      !["view", "verify", "reject"].includes(action) ||
      typeof id !== "string" ||
      !/^[0-9a-f-]{36}$/.test(id)
    )
      return fail("Invalid request.");
    const sql = sqlClient();
    const [row] =
      await sql`select r.object_prefix as prefix,r.level,p.public_id as subject from public.verification_requests r
   join public.profiles p on p.id=r.member where r.review_id=${id} and r.member<>${user.id} and r.expires_at>now()
   and p.status='active' and p.deletion_requested_at is null and p.verification_level<r.level and
   exists(select from public.moderators where member=${user.id})`;
    if (!row || !row.prefix.startsWith(row.subject + "/"))
      return fail("Request unavailable.", 404);
    if (action === "view") {
      const store = bucket(),
        images: string[] = [];
      for (const name of row.level === 3 ? ["id", "selfie"] : ["id"]) {
        const res = await store.send(
          new GetObjectCommand({
            Bucket: "swapit-id-review",
            Key: row.prefix + "/" + name + ".jpg",
          }),
        );
        if (!res.Body) throw Error();
        images.push(
          "data:image/jpeg;base64," +
            Buffer.from(await res.Body.transformToByteArray()).toString(
              "base64",
            ),
        );
      }
      const viewed =
        await sql`insert into public.market_audit(actor,action,subject,reason)
      select ${user.folder},'view_id',${row.subject},'Private review' from public.verification_requests
      where review_id=${id} and expires_at>now() returning id`;
      if (!viewed.length) return fail("Request unavailable.", 409);
      return Response.json({ images }, { headers });
    }
    const rows = await sql`with eligible as (
   select r.member,r.level from public.verification_requests r join public.profiles p on p.id=r.member
   where r.review_id=${id} and r.object_prefix=${row.prefix} and r.expires_at>now() and p.status='active'
   and p.deletion_requested_at is null and r.member<>${user.id} and p.verification_level<r.level
   and exists(select from public.moderators m join public.profiles a on a.id=m.member where m.member=${user.id} and a.status='active')
   and exists(select from public.market_audit where actor=${user.folder} and action='view_id' and subject=p.public_id and created_at>=r.created_at and created_at>now()-interval '2 minutes')
   for update of r,p
  ),finished as (
   update public.verification_requests r set expires_at=now() from eligible e where r.member=e.member returning r.member,r.level
  ),decision as (
   update public.profiles p set verification_level=case when ${action}='verify' then f.level else p.verification_level end from finished f where p.id=f.member returning p.id,p.public_id
  ),notice as (
   insert into public.alerts(recipient,body,destination) select id,case when ${action}='verify' then 'ID approved' else 'ID declined' end,'/account' from decision
  ) insert into public.market_audit(actor,action,subject,reason) select ${user.folder},${action},public_id,'Private review' from decision returning id`;
    if (!rows.length) return fail("Request unavailable.", 409);
    try {
      await purge(row.prefix);
      await sql`delete from public.verification_requests where review_id=${id} and expires_at<=now()`;
    } catch {
      return Response.json({ cleanupPending: true }, { status: 202, headers });
    }
    return Response.json({ ok: true }, { headers });
  } catch {
    return fail("Review unavailable.", 503);
  }
}
