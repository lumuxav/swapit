import type { NeonClient } from "./neon";
import type { AuthUser, PendingProfile } from "./types";

const PENDING_PROFILE_KEY = "swapit_pending_profile";

// Safely grab the user's display name across Better Auth and Supabase-shaped user objects.
export function getUserDisplayName(user: AuthUser | null): string | null {
  if (!user) return null;

  const metaDisplayName = user.user_metadata?.display_name;
  if (typeof metaDisplayName === "string" && metaDisplayName.trim()) {
    return metaDisplayName.trim();
  }

  const metaName = user.user_metadata?.name;
  if (typeof metaName === "string" && metaName.trim()) {
    return metaName.trim();
  }

  if (typeof user.name === "string" && user.name.trim()) {
    return user.name.trim();
  }

  return null;
}

// Keep non-secret sign-up profile fields briefly in localStorage until email verification completes.
// Never store passwords or tokens here.
export function savePendingProfile(profile: PendingProfile): void {
  try {
    localStorage.setItem(PENDING_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage errors (private browsing, restricted storage).
  }
}

export function clearPendingProfile(): void {
  try {
    localStorage.removeItem(PENDING_PROFILE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

function readPendingProfile(email: string | null | undefined): PendingProfile | null {
  if (!email) return null;

  try {
    const raw = localStorage.getItem(PENDING_PROFILE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as Partial<PendingProfile>;
    if (
      typeof parsed.email !== "string" ||
      parsed.email.trim().toLowerCase() !== email.trim().toLowerCase()
    ) {
      return null;
    }

    return {
      email: parsed.email,
      display_name: typeof parsed.display_name === "string" ? parsed.display_name : "",
      phone: typeof parsed.phone === "string" ? parsed.phone : "",
      area: typeof parsed.area === "string" ? parsed.area : "",
    };
  } catch {
    return null;
  }
}

// If the user signed up with email verification enabled, finish saving their profile
// row on their first authenticated session in the same browser.
export async function syncPendingProfile(
  client: NeonClient,
  user: AuthUser
): Promise<boolean> {
  const pending = readPendingProfile(user.email);
  if (!pending) return false;

  try {
    const { error } = await client.from("profiles").upsert(
      {
        id: user.id,
        display_name: pending.display_name || getUserDisplayName(user),
        phone: pending.phone || null,
        area: pending.area || null,
      },
      { onConflict: "id" }
    );

    if (!error) {
      clearPendingProfile();
      return true;
    }
  } catch {
    // Leave pending profile so the next sign-in can retry.
  }

  return false;
}
