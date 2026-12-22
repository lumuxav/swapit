# SwapIt Uganda

A mobile-first goods exchange built with Next.js, TypeScript, Neon Auth and Postgres. Members can list items, compare wants and estimated UGX values, agree on a public meeting point, chat privately after acceptance and confirm an exchange in person. SwapIt does not process payments or guarantee trades.

## Try the demo

Use Node 22 or 24 and npm. No email, API keys or Neon account are needed for this mode.

```sh
npm ci
npm run demo
```

Open [the local marketplace](http://127.0.0.1:3100). Use a single browser tab.

1. As Amina, open Joel’s MacBook Air M1 and offer the iPhone 13 Pro. Suggest a busy meeting spot.
2. Switch to Joel in the demo bar. Choose **My swaps**, accept and send a message.
3. For the simulated handover, confirm as Joel. Switch to Amina to confirm receipt from the other side.
4. Both listings leave the feed. Rate the exchange under **History**.

The preview runs the same SQL functions locally using PGlite and synthetic identities. It downloads a WebAssembly database on first use. Its sample photos are AI-generated. Changes are kept in this browser’s IndexedDB. Clear site data to reset. Do not enter real personal details. Live authentication and email delivery are separate from this demo.

## Live setup

Vercel branch previews use demo mode by default. Production uses Neon. To test the live integration on a staging branch, set `SWAPIT_PREVIEW_LIVE=1` in that preview environment and supply the two matching Neon URLs. Keep the build command set to `npm run build` to run the preview asset preparation step.

1. Create a staging branch of the correct Neon project. Enable Managed Better Auth and the Data API for the same database. Register the deployment origin in Auth trusted domains and verify the intended email delivery settings.
2. On a fresh database run [001](migrations/001_phase1_neon.sql) once, then [002](migrations/002_marketplace.sql) as the same owner. On an existing Phase 1 database apply only 002. Refresh the Data API schema cache. **002 replaces direct writes with permission-checked SQL functions**. Applying it while the old UI is serving traffic will interrupt writes. Coordinate the application and database cutover and retain a restore point.
3. Copy .env.example to .env.local and enter the **public** Neon Auth URL and Data API URL. Add these URLs in Vercel before building. Never put a connection string or private credential in a browser variable.
4. Run `npm run dev`. First verify public browsing signed out, then registration and email verification. Complete profiles in two independent browser sessions. Post, accept, chat, cancel and complete swaps on staging before promoting. Use a fresh deployment when changing public environment variables.

### Diagnosing the feed

The anonymous feed uses a same-origin Next route and a fresh, anonymous Neon SDK client. A signed-in browser can also read from the Data API directly. Check server logs for the **SwapIt RPC** name, status and database code. Verify both URLs, anonymous access, the schema cache and the migration version. No database password is needed to browse. The new frontend requires migration 002.

### Behaviour and limits

- Search runs across open listings before paging, with 12 per page. Saved IDs stay in the current browser per account. Estimated values are supplied by members.
- One photo per listing is compressed in the browser to a JPEG data URL of at most 120,000 bytes. This keeps the pilot independent of a storage bucket. Plan object storage and thumbnails as inventory grows.
- Accepted proposals reserve both listings and decline competing offers atomically. Cancelling before either confirmation reopens the items. Once a handover is confirmed, disputes require human support. A single person cannot finalize a swap.
- The dashboard refreshes on focus and every 30 seconds while viewing swaps. It shows up to 50 recent messages per conversation. Reports are stored for review in public.swap_reports, without automated sanctions.
- Before inviting the public, establish a moderation and dispute process, review privacy, retention and local registration requirements, and test live mail delivery. Three-way trades, paid boosts and automated valuation remain future work.

## Checks

```sh
npm test
npm run typecheck
npm run build
```

The SQL tests use a temporary in-memory Postgres database. For a browser test, run the demo in one terminal and `npm run smoke` in another with `CHROME_BIN` set to the installed Chrome or Chromium executable. It checks mobile and desktop widths, then completes an exchange and a photo listing lifecycle in a fresh context.
