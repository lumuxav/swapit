import { connect, rpc } from "@/lib/neon";
import { browseArgs, type Listing } from "@/lib/types";
export const dynamic = "force-dynamic";
// Only anonymous browsing uses this endpoint. Never forward cookies or accept an arbitrary RPC.
export async function POST(request: Request) {
  try {
    const input = await request.json();
    if (
      !input ||
      Object.keys(input).some((k) => !Object.hasOwn(browseArgs, k)) ||
      (input.p_ids != null &&
        (!Array.isArray(input.p_ids) || input.p_ids.length > 100))
    )
      return Response.json({ error: "Invalid search" }, { status: 400 });
    const data = await rpc<Listing[]>(
      "sw_browse",
      { ...browseArgs, ...input },
      connect(),
    );
    return Response.json(
      { data },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    console.error(
      "Anonymous feed unavailable",
      e instanceof Error ? e.name : "Error",
    );
    return Response.json(
      { error: "Live listings are unavailable. Try refreshing in a moment." },
      { status: 503 },
    );
  }
}
