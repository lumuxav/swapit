// The demo runs entirely inside the preview browser. No live database credentials.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { mkdir, readdir, copyFile } from "node:fs/promises";
const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("..", import.meta.url));
const dist = dirname(require.resolve("@electric-sql/pglite"));
const build = process.argv.includes("--build");
const preview =
  process.env.VERCEL_ENV !== "production" &&
  (!build ||
    process.env.SWAPIT_LOCAL_DEMO === "1" ||
    (process.env.VERCEL_ENV === "preview" &&
      process.env.SWAPIT_PREVIEW_LIVE !== "1"));
if (preview) {
  const dir = join(root, "public", "swapit-preview");
  await mkdir(dir, { recursive: true });
  for (const file of await readdir(dist))
    if (/\.(js|wasm|data)$/.test(file))
      await copyFile(join(dist, file), join(dir, file));
  for (const name of [
    "scripts/fixtures-core.mjs",
    "scripts/preview-runtime.mjs",
    "migrations/001_phase1_neon.sql",
    "migrations/002_marketplace.sql",
    "migrations/003_profiles.sql",
    "migrations/007_community.sql",
    "migrations/008_pilot.sql",
    "migrations/006_safety.sql",
    "migrations/005_matching.sql",
    "migrations/004_handovers.sql",
  ]) {
    await copyFile(join(root, name), join(dir, name.split("/")[1]));
  }
}
if (!build) {
  const child = spawn(
    process.execPath,
    [
      require.resolve("next/dist/bin/next"),
      "dev",
      "-H",
      "127.0.0.1",
      "-p",
      "3100",
    ],
    { stdio: "inherit", env: { ...process.env, SWAPIT_LOCAL_DEMO: "1" } },
  );
  child.on("exit", (code) => process.exit(code ?? 1));
}
