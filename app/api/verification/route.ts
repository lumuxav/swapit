import { authorize, fail, sqlClient, put, purge, jpeg } from "@/lib/services";
import { NEW_ACCOUNT_LIMIT } from "@/lib/config";

const noStore = { headers: { "Cache-Control": "private, no-store" } };
const privateBucket = "swapit-id-review";

export async function POST(req: Request) {
  try {
    const member = await authorize(req, "verification", 3);
    if (member instanceof Response) return member;
    if (!member.high)
      return fail("ID checks are only for high-value listings.", 403);
    const payload = await req.json().catch(() => null);
    if (![2, 3].includes(payload?.level) || payload?.consent !== true)
      return fail("Please review the verification terms.");
    const { level, id, selfie } = payload;
    let document, face;
    try {
      document = jpeg(id);
      face = level === 3 ? jpeg(selfie) : null;
    } catch {
      return fail("Invalid photo. Choose a smaller image.");
    }

    const prefix = member.folder + "/" + crypto.randomUUID(),
      sql = sqlClient();
    // Reserve an *expired* slot. Incomplete uploads never appear as pending reviews.
    // If the process stops, the scheduled cleanup can reclaim the reservation.
    const inserted =
      await sql`insert into public.verification_requests(member,level,object_prefix,expires_at)
 select id,${level},${prefix},now() from public.profiles where id=${member.id}
 and verification_level<${level} and status='active' and accepted_at is not null
 on conflict(member) do nothing returning member`;
    if (!inserted.length)
      return fail(
        "There is already a review or a higher verification level.",
        409,
      );
    try {
      await put(privateBucket, prefix + "/id.jpg", document);
      if (face) await put(privateBucket, prefix + "/selfie.jpg", face);
      const ready = await sql`update public.verification_requests r
        set expires_at=r.created_at+interval '6 days'
        from public.profiles p where r.member=${member.id} and r.object_prefix=${prefix}
        and r.created_at>now()-interval '5 minutes' and r.expires_at=r.created_at
        and p.id=r.member and p.status='active' and p.deletion_requested_at is null
        and p.verification_level<r.level and exists(select 1 from public.items
          where owner_id=p.id and status='open' and est_value_ugx>${NEW_ACCOUNT_LIMIT})
        returning r.member`;
      if (ready.length) return Response.json({ ok: true }, noStore);
    } catch {
      // Resolve an ambiguous final database response before removing any files.
      const pending = await sql`select 1 from public.verification_requests
        where member=${member.id} and object_prefix=${prefix} and expires_at>now()`;
      if (pending.length) return Response.json({ ok: true }, noStore);
    }
    await purge(prefix);
    await sql`delete from public.verification_requests where member=${member.id} and object_prefix=${prefix}`;
    return fail("Could not save the photos.", 503);
  } catch {
    return fail("Could not submit your identity check.", 503);
  }
}

// No client-supplied member ID or path. Withdrawal stays available if submissions are paused.
export async function DELETE(req: Request) {
  try {
    const member = await authorize(req, "withdrawal", 12);
    if (member instanceof Response) return member;
    const sql = sqlClient();
    const [row] =
      await sql`update public.verification_requests set expires_at=now()
      where member=${member.id} and expires_at>created_at returning object_prefix`;
    if (!row) return fail("There is no pending review.", 404);
    try {
      await purge(row.object_prefix);
      await sql`delete from public.verification_requests where member=${member.id} and object_prefix=${row.object_prefix}`;
      return Response.json({ removed: true }, noStore);
    } catch {
      // The request is no longer reviewable. Leave the expired record for the cleanup job.
      return Response.json({ removed: false }, { ...noStore, status: 202 });
    }
  } catch {
    return fail("Could not withdraw your request.", 503);
  }
}
