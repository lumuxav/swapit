import { createClient } from "@neon/neon-js";

function endpoint(value: string | undefined) {
  if (!value || value.includes("ep-your-project")) return "";
  try {
    const u = new URL(value.trim());
    if (
      u.username ||
      u.password ||
      u.search ||
      u.hash ||
      u.protocol !== "https:"
    )
      return "";
    return u.href.replace(/\/+$/, "");
  } catch {
    return "";
  }
}
export function connect() {
  const auth = endpoint(process.env.NEXT_PUBLIC_NEON_AUTH_URL);
  const api = endpoint(process.env.NEXT_PUBLIC_NEON_DATA_API_URL);
  if (!auth || !api)
    throw Error(
      "Live service is not configured. Check the two Neon URLs in the deployment settings.",
    );
  return createClient({
    auth: { url: auth, allowAnonymous: true },
    dataApi: { url: api },
  });
}
let singleton: ReturnType<typeof connect> | undefined;
export function client() {
  return (singleton ??= connect());
}
export async function rpc<T>(
  fn: string,
  args: Record<string, unknown> = {},
  db = client(),
): Promise<T> {
  const { data, error, status } = await db
    .rpc(fn, args)
    .abortSignal(AbortSignal.timeout(18000));
  if (error) {
    console.error("SwapIt RPC", fn, status, error.code);
    if (error.code === "P0001") throw Error(error.message);
    if (["PGRST202", "42883"].includes(error.code))
      throw Error(
        "Marketplace update pending. The database schema needs refreshing.",
      );
    if (status === 401 || status === 403)
      throw Error("Access denied. Check your session and try again.");
    throw Error("Could not reach the marketplace. Please try again.");
  }
  return data as T;
}
