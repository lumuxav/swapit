// Copied alongside PGlite for preview builds only. Data never leaves this browser.
import { PGlite } from "./index.js";
import { seed, run, id } from "./fixtures-core.mjs";
async function connect() {
  const db = new PGlite("idb://swapit-preview-v8");
  const { rows } = await db.query(
    "select to_regclass('public.swaps') as initialized",
  );
  if (!rows[0].initialized) {
    const scripts = await Promise.all(
      [
        "001_phase1_neon",
        "002_marketplace",
        "003_profiles",
        "004_handovers",
        "005_matching",
        "006_safety",
        "007_community",
        "008_pilot",
      ].map(async (name) => {
        const r = await fetch(new URL(name + ".sql", import.meta.url));
        if (!r.ok) throw Error("Demo unavailable.");
        return r.text();
      }),
    );
    await seed(db, scripts);
    // Ruth can moderate fictional reports in the browser-only demo.
    await db.query("insert into public.moderators(member) values ($1)", [
      id(3),
    ]);
  }
  return db;
}
const database = connect();
export async function execute(who, fn, args) {
  const db = await database;
  const result = await run(db, who, fn, args);
  if (!["sw_browse", "sw_dashboard"].includes(fn)) await db.syncToFs();
  return result;
}
