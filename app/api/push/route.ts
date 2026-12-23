import { authorize, fail, sqlClient } from "@/lib/services";
import { sendNotification } from "web-push";

export async function POST(req: Request) {
  try {
    const member = await authorize(req, "push", 150);
    if (member instanceof Response) return member;
    const { action, subscription } = await req.json(),
      sql = sqlClient();
    if (action === "deliver") {
      // Members can wake the queue but cannot choose a target, URL, or message.
      const jobs =
        await sql`with todo as (select a.id from public.alerts a join public.profiles p on p.id=a.recipient where p.status='active' and not a.seen
     and a.created_at>now()-interval '5 minutes' and a.push_claimed_at is null and exists(select from public.push_devices d where d.member=a.recipient)
     order by a.id limit 20 for update of a skip locked), claimed as
     (update public.alerts set push_claimed_at=now() where id in(select id from todo) returning recipient)
     select endpoint,p256dh,auth_key from public.push_devices where member in(select recipient from claimed)`;
      await Promise.allSettled(
        jobs.map(async (job) => {
          try {
            await sendNotification(
              {
                endpoint: job.endpoint,
                keys: { p256dh: job.p256dh, auth: job.auth_key },
              },
              JSON.stringify({ title: "SwapIt" }),
              {
                TTL: 300,
                timeout: 5500,
                vapidDetails: {
                  subject: process.env.WEB_PUSH_CONTACT!,
                  privateKey: process.env.WEB_PUSH_PRIVATE_KEY!,
                  publicKey: process.env.WEB_PUSH_PUBLIC_KEY!,
                },
              },
            );
          } catch (e) {
            if (
              [404, 410].includes(
                (e as { statusCode?: number }).statusCode ?? 0,
              )
            )
              await sql`delete from public.push_devices where endpoint=${job.endpoint}`;
          }
        }),
      );
    } else {
      const endpoint = subscription?.endpoint;
      if (
        typeof endpoint !== "string" ||
        endpoint.length > 2048 ||
        !/^https:\/\/(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|(?:[a-z0-9-]+\.)?push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)\/[a-zA-Z0-9_./:-]+$/.test(
          endpoint,
        )
      )
        return fail("Unsupported notification service.");
      if (action === "unsubscribe") {
        await sql`delete from public.push_devices where endpoint=${endpoint} and member=${member.id}`;
      } else if (action === "subscribe") {
        const { p256dh, auth } = subscription.keys ?? {};
        if (!/^[\w-]{87}$/.test(p256dh) || !/^[\w-]{22}$/.test(auth))
          return fail("Invalid request.");
        const saved =
          await sql`insert into public.push_devices(member,endpoint,p256dh,auth_key)
     select ${member.id},${endpoint},${p256dh},${auth} where (select count(*) from public.push_devices where member=${member.id})<5
     on conflict(endpoint) do update set member=excluded.member where push_devices.p256dh=excluded.p256dh and push_devices.auth_key=excluded.auth_key returning member`;
        if (!saved.length) return fail("Try again later.", 429);
      } else return fail("Invalid request.");
    }
    return Response.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return fail("Service unavailable.", 503);
  }
}
