import { connect, rpc } from "@/lib/neon";
export async function POST(req: Request) {
  try {
    const { p_id, p_offset } = await req.json();
    if (
      typeof p_id !== "string" ||
      !/^[a-f0-9]{8}-([a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(p_id) ||
      !Number.isInteger(p_offset) ||
      p_offset < 0 ||
      p_offset > 1000000
    )
      return Response.json({ error: "Invalid profile link." }, { status: 400 });
    return Response.json(
      { data: await rpc("sw_member", { p_id, p_offset }, connect()) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      { error: "Could not load the member profile." },
      { status: 503 },
    );
  }
}
