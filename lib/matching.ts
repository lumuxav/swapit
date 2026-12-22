import type { Listing } from "./types";
function overlaps(title: string, wants: string | null) {
  const tokens = title
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(
      (word) => word.length > 2 && !["and", "the", "for", "new"].includes(word),
    );
  return (wants || "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .some((word) => tokens.includes(word));
}
export function matchScore(item: Listing, target: Listing) {
  return (
    Number(overlaps(item.title, target.wants)) +
    Number(overlaps(target.title, item.wants))
  );
}
