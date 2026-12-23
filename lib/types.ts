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

export const categories = [
  "Phones",
  "Computers",
  "Electronics",
  "Fashion",
  "Home",
  "Sports",
  "Other",
];
export type Listing = {
  starter?: boolean;
  avatar?: string | null;
  shared_group?: boolean;
  member_id?: string;
  verification_level?: number;
  completed_swaps?: number;
  id: string;
  title: string;
  description: string | null;
  condition: string | null;
  est_value_ugx: number | null;
  wants: string | null;
  area: string | null;
  status: string;
  created_at: string;
  category: string;
  photo: string | null;
  member?: string;
  mine?: boolean;
  rating?: number | null;
};
export type Profile = {
  avatar?: string | null;
  phone_verified_at: string | null;
  deletion_requested_at: string | null;
  share_phone: boolean;
  public_id: string;
  verification_level: number;
  completed_swaps: number;
  status: string;
  display_name: string;
  area: string;
  phone: string | null;
  accepted_at: string | null;
};
export type Swap = {
  counter?: boolean;
  disputed: boolean;
  code: string;
  amount: number;
  iPay: boolean;
  contact: string | null;
  member_id?: string;
  id: string;
  outgoing: boolean;
  status: "pending" | "accepted" | "declined" | "cancelled" | "completed";
  place: string;
  note: string;
  offered: string;
  wanted: string;
  name: string;
  changed_at: string;
  confirmed: boolean;
  partnerConfirmed: boolean;
  stars: number | null;
  messages: { id: number; body: string; sent_at: string; mine: boolean }[];
};
export type Dashboard = {
  policy?: { cap: number; starter: boolean; verified: boolean };
  holding?: { id: string; title: string }[];
  moderator: boolean;
  pending_id: boolean;
  alerts: {
    id: number;
    seen: boolean;
    body: string;
    created_at: string;
    destination: string;
  }[];
  chains: Chain[];
  profile: Profile | null;
  items: Listing[];
  swaps: Swap[];
};
export const blank: Dashboard = {
  moderator: false,
  alerts: [],
  pending_id: false,
  profile: null,
  items: [],
  swaps: [],
  chains: [],
};
export const browseArgs = {
  p_term: "",
  p_area: "",
  p_category: "",
  p_sort: "new",
  p_offset: 0,
  p_id: null,
  p_ids: null,
};
export type PublicMember = {
  avatar?: string | null;
  id: string;
  display_name: string;
  area: string;
  verification_level: number;
  completed_swaps: number;
  rating_count: number;
  avg_rating: number | null;
  reviews: { stars: number; comment: string | null }[];
  open_count: number;
  items: Listing[];
};
export type Chain = {
  disputed: boolean;
  id: string;
  status: string;
  approved: boolean;
  confirmed: boolean;
  code: string;
  confirmations: number;
  approvals: number;
  place: string;
  legs: {
    name: string;
    mine: boolean;
    member_id: string;
    give: string;
    receive: string;
    value: number;
  }[];
};
