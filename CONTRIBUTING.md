# Developing SwapIt

[Project home](README.md) · [Architecture](docs/README.md) · [Deployment](docs/deployment.md) · [Mobile](mobile/README.md)

## Choose your environment

Use Node.js 24 and npm. Run the web commands from the repository root. The mobile app has a separate package and lockfile. Shell examples use Bash.

| Goal | Command | Data source |
| --- | --- | --- |
| Try sample trades | `npm run demo` | Browser-local PGlite on [port 3100](http://127.0.0.1:3100) |
| Develop with a real sign-in | `npm run dev` | The Neon branch selected in `.env.local`, normally [port 3000](http://localhost:3000) |
| Run the test suites | `npm test` | Local SQL fixtures and simulated provider calls |
| Check the normal web build | `npm run build` then `npm start` | Uses configured live endpoints for normal app requests |

### Start without credentials

```sh
npm ci
npm run demo
```

Look for the sample-listings banner. Use the **Demo member** selector to move between Guest, Amina, Joel and Ruth. The seeded profiles have three completed trades each. Ruth is the sample moderator. Open **Matches** as Amina and select the headphones to try the bicycle and sofa cycle. Use the same browser tab when switching actors. Separate browser profiles do not share the demo database.

The [demo script](scripts/demo.mjs) prepares ignored assets under `public/swapit-preview/`. To reset a demo, clear site data for the local demo origin or use a fresh browser profile. Use fictional data. Never use a real ID, sign-in code or private contact detail in a fixture.

### Develop against Neon

Follow the [database setup](migrations/README.md) on an isolated development branch. Copy [.env.example](.env.example) to `.env.local`, set the public Auth and Data API endpoints for that branch and allow the development origin in Auth. Start `npm run dev`. See [environment settings](docs/deployment.md#environment-settings) for the optional server routes.

Stop a running Next.js process before changing build modes in the same checkout. Each process writes to `.next/`. Use a clean checkout for release builds to avoid including generated preview assets.

## Run checks

```sh
npm run typecheck
npm test
npm run build
```

[package.json](package.json) runs the Node SQL tests before Vitest. A failed SQL suite stops the command before the TypeScript suites. The fixtures emulate identities and database roles. They cannot verify a real Neon sign-in or a provider’s credentials.

| Change | Relevant tests |
| --- | --- |
| Search, private fields, offers, reservations and reviews | [Marketplace](tests/market.test.mjs) · [Matching](tests/matching.test.ts) |
| Three-party approvals and competing reservations | [Chains](tests/chains.test.mjs) |
| Groups, alerts, reporting, limits and moderation | [Community](tests/community.test.mjs) · [Safety](tests/safety.test.mjs) · [Pilot](tests/pilot.test.mjs) |
| Optional services, private document handling and push | [Verification](tests/verification.test.ts) |
| Interface translation and placeholders | [Language](tests/language.test.ts) |

### Browser walkthrough

The [Playwright script](scripts/smoke.mjs) expects a fresh **sample preview** at `http://127.0.0.1:3100`. It changes fictional data. Keep `SWAPIT_PREVIEW_LIVE` unset. Use an installed Chromium or Chrome executable. The project uses `playwright-core`.

In terminal one, from the project root, run

```sh
VERCEL_ENV=preview npm run build
npm start -- -H 127.0.0.1 -p 3100
```

In terminal two, substitute the actual executable path and run

```sh
CHROME_BIN=/absolute/path/to/chromium npm run smoke
```

Expect checks for viewport widths from 320 to 1440 pixels, moderator access, language persistence, a complete three-way exchange, group membership, feedback, profile photos, counteroffers, direct chat, confirmation, rating and listing photo edits. Stop the server with Ctrl+C.

If the sample banner is missing, stop and check the build mode and [Next configuration](next.config.mjs). A server started from a normal build cannot switch to the demo just by changing its start command.

## Keep changes consistent

1. Add a regression test for the case you changed. For a permission change, test the allowed user and someone who must be denied.
2. Add schema changes as a new numbered migration. Update the three migration lists and the preview fixture contract in the [migration guide](migrations/README.md#adding-a-migration).
3. Wrap interface copy in `<T>` or use `t()` from [Language](components/Language.tsx). Preserve named placeholders, add Luganda text in [the dictionary](lib/luganda.ts), and check both languages on small screens. The mobile companion has its own strings.
4. Update the relevant guide when an action, API, setting or operational responsibility changes. Include the test results and rollout order in your change description.

Report reproducible UI bugs with the page, browser, language, steps, expected result and actual result. Use synthetic examples. Remove names, private links, messages, credentials and codes from screenshots and logs.
