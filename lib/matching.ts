import type { Listing } from "./types";
type Candidate = Pick<Listing, "title" | "wants" | "category">;
export type Entry = Candidate &
  Pick<Listing, "id" | "area" | "est_value_ugx"> & {
    starter?: boolean;
    member_id: string;
    member: string;
    mine: boolean;
  };
const ignore = new Set([
  "and",
  "the",
  "for",
  "new",
  "like",
  "want",
  "with",
  "good",
  "any",
  "other",
  "swap",
  "offers",
  "something",
  "condition",
  "return",
  "njagala",
  "oba",
  "nga",
  "era",
  "ekintu",
  "ebintu",
  "ekirala",
  "ebirala",
  "ekirungi",
]);
// The catalog stores category codes in English. Use the same tokens for
// common Luganda requests without changing what a member actually wrote.
const equivalents = new Map([
  ["essimu", "phone"],
  ["ssimu", "phone"],
  ["amasimu", "phone"],
  ["kompyuta", "computer"],
  ["kompyuuta", "computer"],
  ["kkamera", "camera"],
  ["kamera", "camera"],
  ["eggaali", "bicycle"],
  ["ggaali", "bicycle"],
  ["amagaali", "bicycle"],
  ["ensawo", "bag"],
  ["essaawa", "watch"],
  ["emizannyo", "sport"],
]);
function words(value: string | null) {
  return new Set(
    (value || "")
      .toLowerCase()
      .replace(/(iphone|pixel|galaxy)\s*(?=\d)/g, "$1 ")
      .replace(/(\d)(pro|max|ultra|plus|mini|xl|fe)\b/g, "$1 $2")
      .split(/[^a-z0-9]+/)
      .map((w) => (w.length > 3 && w.endsWith("s") ? w.slice(0, -1) : w))
      .map((w) => equivalents.get(w) ?? w)
      .filter((w) => w.length > 1 && !ignore.has(w)),
  );
}
function labels(item: Candidate) {
  return new Set([...words(item.title), ...words(item.category)]);
}
// Compare explicit phone model requests before using broad category matches.
function models(value: string) {
  return Array.from(
    value
      .toLowerCase()
      .matchAll(
        /\b(iphone|pixel|galaxy)\s*([saz]?\d{1,3}[a-z]?)\s*(pro\s*max|pro\s*xl|pro|ultra|plus|mini|max|xl|fe|\+)?(?=\b|\W|$)/g,
      ),
    (m) => m[1] + m[2] + (m[3] ?? "").replace(/\s/g, "").replace("+", "plus"),
  );
}
export function matches(a: Candidate, b: Candidate) {
  const wanted = models(a.wants || "");
  if (wanted.length) {
    const offered = models(b.title);
    if (wanted.some((model) => offered.includes(model))) return true;
    return (a.wants || "")
      .split(/\s+(?:or|oba)\s+|[,/]/i)
      .some(
        (part) =>
          !models(part).length &&
          [...words(part)].some((x) => labels(b).has(x)),
      );
  }
  const want = words(a.wants);
  return [...labels(b)].some((w) => want.has(w));
}
export function matchScore(a: Candidate, b: Candidate) {
  return Number(matches(a, b)) + Number(matches(b, a));
}
export type Suggestion = { offer: Entry; target: Entry; third?: Entry };
export function findMatches(items: Entry[], own: string) {
  const mine = items.find((i) => i.id === own && i.mine);
  const direct: Suggestion[] = [],
    chains: Suggestion[] = [];
  if (!mine) return { direct, chains };
  const index = new Map<string, Entry[]>();
  for (const item of items) {
    if (item.mine || item.member_id === mine.member_id) continue;
    for (const word of labels(item)) {
      if (!index.has(word)) index.set(word, []);
      index.get(word)!.push(item);
    }
  }
  const candidates = (item: Entry) =>
    new Set([...words(item.wants)].flatMap((w) => index.get(w) || []));
  const back = new Set(
    items.filter((i) => !i.mine && matches(i, mine)).map((i) => i.id),
  );
  for (const b of candidates(mine)) {
    if (!matches(mine, b)) continue;
    if (back.has(b.id)) direct.push({ offer: mine, target: b });
    if (chains.length >= 60) continue;
    for (const c of candidates(b)) {
      if (b.member_id !== c.member_id && back.has(c.id) && matches(b, c))
        chains.push({ offer: mine, target: b, third: c });
      if (chains.length >= 60) break;
    }
  }
  return { direct, chains };
}
