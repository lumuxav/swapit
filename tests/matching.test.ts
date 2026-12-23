import { expect, it } from "vitest";
import { findMatches, matches, type Entry } from "../lib/matching";
const entry = (
  id: string,
  title: string,
  wants: string,
  category = "Other",
): Entry => ({
  id,
  title,
  member_id: id,
  member: id,
  mine: id === "A",
  wants,
  category,
  area: "Kira",
  est_value_ugx: 90000,
});
const a = entry("A", "Phone!", "A fridge");
const b = entry("B", "FRIDGE", "laptop");
const c = entry("C", "Laptop", "phones");
it("checks both wants and handles plural, punctuation and category", () => {
  expect(matches(a, b)).toBe(true);
  expect(findMatches([a, b], "A").direct).toHaveLength(0);
  expect(findMatches([a, { ...b, wants: "Phone" }], "A").direct).toHaveLength(
    1,
  );
  expect(matches(c, entry("X", "Pixel", "Laptop", "Phones"))).toBe(true);
  expect(matches(b, entry("Y", "Fridge", "laptop"))).toBe(false);
});
it("finds closed three-way cycles with three distinct owners", () => {
  expect(findMatches([a, b, c], "A").chains[0]).toEqual({
    offer: a,
    target: b,
    third: c,
  });
  expect(
    findMatches([a, b, { ...c, member_id: "B" }], "A").chains,
  ).toHaveLength(0);
  expect(
    findMatches([a, b, { ...c, wants: "Camera" }], "A").chains,
  ).toHaveLength(0);
  expect(findMatches([a, b, c], "B").chains).toHaveLength(0);
});

it("matches common Luganda wants with English categories and titles", () => {
  const a = entry("A", "Kkamera", "Njagala essimu");
  const b = entry("B", "Pixel", "Camera", "Phones");
  expect(findMatches([a, b], "A").direct).toHaveLength(1);
  expect(
    matches(
      entry("A", "Bike", "Ekintu ekirala"),
      entry("B", "Ekintu ekirala", "Phone"),
    ),
  ).toBe(false);
});
