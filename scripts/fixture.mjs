import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs/promises";
import { seed } from "./fixtures-core.mjs";
export { id, run } from "./fixtures-core.mjs";
export async function setup() {
  const migrations = await Promise.all(
    [
      "001_phase1_neon",
      "002_marketplace",
      "003_profiles",
      "004_handovers",
      "005_matching",
      "006_safety",
      "007_community",
      "008_pilot",
    ].map((name) =>
      fs.readFile(
        new URL("../migrations/" + name + ".sql", import.meta.url),
        "utf8",
      ),
    ),
  );
  return seed(new PGlite(), migrations);
}
