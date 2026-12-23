import { authorize, fail, sqlClient, put, purge, jpeg } from "@/lib/services";
export async function POST(req: Request) {
  try {
    const member = await authorize(req, "verification", 3);
    if (member instanceof Response) return member;
    if (!member.high)
      return fail("ID checks are only for high-value listings.", 403);
    const { level, id, selfie, consent } = await req.json();
    if (![2, 3].includes(level) || consent !== true)
      return fail("Please review the verification terms.");
    const document = jpeg(id),
      face = level === 3 ? jpeg(selfie) : null;
    const prefix = member.folder + "/" + crypto.randomUUID(),
      sql = sqlClient();
    const inserted =
      await sql`insert into public.verification_requests(member,level,object_prefix,expires_at)
 select id,${level},${prefix},now()+interval '6 days' from public.profiles where id=${member.id} and verification_level<${level} and status='active'
 on conflict(member) do nothing returning member`;
    if (!inserted.length)
      return fail("There is already a review or a higher verification level.");
    try {
      await put("swapit-id-review", prefix + "/id.jpg", document);
      if (face) await put("swapit-id-review", prefix + "/selfie.jpg", face);
    } catch {
      await purge(prefix);
      await sql`delete from public.verification_requests where object_prefix=${prefix}`;
      return fail("Could not save the photos.", 503);
    }
    return Response.json({ ok: true });
  } catch {
    return fail("Could not submit your identity check.", 503);
  }
}
