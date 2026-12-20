// Types matching the Phase 1 public.items and public.profiles tables.
// Note: owner_id and profile phone are never selected for the public feed.

export interface AuthUser {
  id: string;
  email?: string | null;
  name?: string | null;
  user_metadata?: Record<string, unknown>;
}

export interface PendingProfile {
  email: string;
  display_name: string;
  phone: string;
  area: string;
}

export interface OpenItem {
  id: string;
  title: string;
  description: string | null;
  condition: string | null;
  est_value_ugx: number | null;
  wants: string | null;
  area: string | null;
  status: string;
  created_at: string;
}

export interface ProfilePrefill {
  area: string | null;
}

export const CONDITION_OPTIONS = [
  "New",
  "Like new",
  "Good",
  "Fair",
  "Needs repair",
] as const;

// Common areas to speed up typing on phones (users can still type any area).
export const SUGGESTED_AREAS = [
  "Busega",
  "Nakawa",
  "Ntinda",
  "Wandegeya",
  "Makerere",
  "Kansanga",
  "Kira",
  "Najjera",
  "Kololo",
  "Bugolobi",
  "Mengo",
  "Rubaga",
  "Kawempe",
  "Makindye",
  "Entebbe",
  "Jinja",
  "Mbarara",
] as const;
