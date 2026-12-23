import { services, fail } from "@/lib/services";
export async function GET(
  req: Request,
  ctx: { params: Promise<{ folder: string; key: string }> },
) {
  const { folder, key } = await ctx.params;
  if (
    !services.photos ||
    ![folder, key].every((x) => /^[0-9a-f-]{36}$/.test(x))
  )
    return fail("Unavailable.", 404);
  return Response.redirect(
    process.env.NEON_STORAGE_ENDPOINT!.replace(/\/+$/, "") +
      "/item-photos/" +
      folder +
      "/" +
      key +
      ".jpg",
    302,
  );
}
