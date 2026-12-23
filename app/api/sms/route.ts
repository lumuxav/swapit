import { authorize, fail, sqlClient } from "@/lib/services";
export async function POST(req: Request) {
  try {
    const { action, code } = await req.json();
    const check = action === "check";
    if (
      (!check && action !== "send") ||
      (check && !/^\d{4,10}$/.test(String(code)))
    )
      return fail("Check your verification code.");
    const member = await authorize(req, "sms", check ? 12 : 5);
    if (member instanceof Response) return member;
    const sql = sqlClient();
    const [p] =
      await sql`select phone from public.profiles where id=${member.id} and status='active'`;
    if (!/^\+256\d{9}$/.test(p?.phone || ""))
      return fail("Save your Ugandan phone number first.");
    const env = process.env;
    const auth = Buffer.from(
      env.TWILIO_ACCOUNT_SID + ":" + env.TWILIO_AUTH_TOKEN,
    ).toString("base64");
    const r = await fetch(
      "https://verify.twilio.com/v2/Services/" +
        env.TWILIO_VERIFY_SERVICE_SID +
        (check ? "/VerificationCheck" : "/Verifications"),
      {
        method: "POST",
        headers: { Authorization: "Basic " + auth },
        body: new URLSearchParams(
          check
            ? { To: p.phone, Code: String(code) }
            : { To: p.phone, Channel: "sms" },
        ),
        signal: AbortSignal.timeout(13000),
      },
    );
    if (!r.ok) return fail("Verification failed. Check your number or code.");
    const result = await r.json();
    if (check) {
      if (result.status !== "approved" || result.to !== p.phone)
        return fail("Incorrect or expired code.");
      const rows =
        await sql`update public.profiles set phone_verified_at=now() where id=${member.id} and phone=${p.phone} returning id`;
      if (!rows.length) return fail("Your number changed. Please start again.");
    }
    return Response.json({ ok: true });
  } catch {
    return fail("Could not complete verification.", 503);
  }
}
