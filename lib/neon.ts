import { createClient } from "@neon/neon-js/supabase";

// Read env vars directly so Next.js can inline them for the browser bundle.
const neonAuthUrl = process.env.NEXT_PUBLIC_NEON_AUTH_URL ?? "";
const neonDataApiUrl = process.env.NEXT_PUBLIC_NEON_DATA_API_URL ?? "";

function buildNeonClient() {
  return createClient({
    auth: {
      url: neonAuthUrl,
      // Lets logged-out visitors browse open items via the Postgres "anonymous" role.
      allowAnonymous: true,
    },
    dataApi: {
      url: neonDataApiUrl,
    },
  });
}

export type NeonClient = ReturnType<typeof buildNeonClient>;

let cachedClient: NeonClient | null = null;

export function isNeonConfigured(): boolean {
  return Boolean(neonAuthUrl && neonDataApiUrl);
}

// Lazy singleton browser client.
// Returns null if env vars are missing so builds and UI errors fail safely.
export function getNeonClient(): NeonClient | null {
  if (!isNeonConfigured()) {
    return null;
  }

  if (!cachedClient) {
    cachedClient = buildNeonClient();
  }

  return cachedClient;
}
