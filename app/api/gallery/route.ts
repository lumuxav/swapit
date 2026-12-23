import { connect, rpc } from "@/lib/neon";
export async function POST(req: Request) {
  try {
    const { p_item } = await req.json();
    if (typeof p_item !== "string" || !/^[a-f0-9-]{36}$/i.test(p_item))
      return Response.json({ error: "Invalid listing." }, { status: 400 });
    return Response.json(
      { data: await rpc("sw_gallery", { p_item }, connect()) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ error: "Could not load photos." }, { status: 503 });
  }
}
