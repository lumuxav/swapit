import { authorize, put, jpeg, fail } from "@/lib/services";
export async function POST(req: Request) {
  try {
    const member = await authorize(req, "photos", 60);
    if (member instanceof Response) return member;
    const key = member.folder + "/" + crypto.randomUUID();
    await put("item-photos", key + ".jpg", jpeg((await req.json()).photo));
    return Response.json({ path: "/api/photo/" + key });
  } catch {
    return fail("Photo upload unavailable.", 503);
  }
}
