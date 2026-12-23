# SwapIt Uganda

A mobile-first barter marketplace on Next.js, Neon Postgres, Neon Auth and the Neon Data API. People can search for goods, save items in their browser, find reciprocal and three-way matches, agree on public handovers, and review completed direct trades. SwapIt never collects a top-up or guarantees an exchange.

## Development and tests

Use Node 22 or 24 and npm.

```sh
npm ci
npm test
npm run typecheck
npm run build
npm run demo
```

Open [the local demo](http://127.0.0.1:3100). Amina, Joel and Ruth are fictional members with simulated prior swaps. Images are synthetic. The preview database uses PGlite in IndexedDB on your device. Clear site data to reset. Never enter real contact or identity details in a preview. A new preview database version starts fresh.

To run the browser checks, build with VERCEL_ENV=preview, start the build on 127.0.0.1 port 3100 and run npm run smoke with CHROME_BIN pointing to Chromium. The script tests widths from 320 to 1440 px, language switching, chain approval, alerts, profiles, groups, direct swaps, codes, reviews and multi-photo listing edits.

## Release checklist

1. Inspect the current branch, schema and installed migrations. Test on a separate Neon branch using a single database owner. Use the actual Neon Auth and Data API endpoints for that branch.
2. On a **fresh** database apply migrations 001 through 007 in order. An existing database with 002 installed only needs 003 through 007. Each migration runs once. 004 replaces access to the old confirmation action. Coordinate database rollout and redeployment before taking offers.
3. Refresh the Neon Data API schema cache. The only guest RPCs are sw_browse, sw_gallery and sw_member. Members cannot write tables directly. Keep RLS on for every table. No browser connection string is required.
4. Set the two public Neon URLs from .env.example and register the deployed origin in Neon Auth. Check signup, sign-in and verification email delivery. If email verification delays creation of a session, complete the profile after verifying. Set SWAPIT_PREVIEW_LIVE=1 only in a preview with dedicated staging URLs. Normal previews use fake data.
5. Test with separate accounts. Post two items under UGX 300,000 with reciprocal wants. Open Matches and send a proposal. Check terms, contact consent and reservation. Test cancellation, then confirm receipt only once each person has the item. Try a three-way cycle in the demo with Amina's headphones, Joel's bicycle and Ruth's sofa.
6. Before inviting the public, confirm PDPO registration, legal review, retention, a support contact, moderator appointments and dispute coverage. Review the Luganda wording with a native speaker, especially consent and safety notices. The app translates its controls, notifications and known errors. Member content, proper names, browser prompts and unexpected provider errors may stay in their original language.

## What changed

| Migration | Functionality |
| --- | --- |
| 003_profiles | Public member IDs, status, trust levels, completed counts and written reviews |
| 004_handovers | Opt-in WhatsApp contacts, six-digit codes and agreed direct top-ups |
| 005_matching | Lightweight matching data and three-person reservations with independent confirmation |
| 006_safety | Staff-reviewed deletion requests, moderation reports, disputes, starter limits and chat checks |
| 007_community | Groups, galleries, private notifications, moderator permissions and optional verification records |

Match suggestions use word and category overlap. They can be wrong. Direct offers support a recorded top-up only. An accepted three-way proposal requires all three people to meet and confirm. Review comments and private messages currently apply to direct swaps. The starter cap is enforced in 006_safety.sql. Keep lib/config.ts and any new migration in sync if it changes. Signed-in pages refresh periodically and on focus. The alert inbox shows the latest 40 events.

## Operator checklist

- Confirm the operator's identity independently. Only the database owner should appoint a moderator by adding the confirmed profile ID to public.moderators. There is no automatic first-user promotion. Moderators use /admin and cannot adjudicate reports involving themselves. Resolve disputed handovers with the people involved before clearing a hold. Freezing a member does not settle their dispute.
- Review public.profiles.deletion_requested_at regularly. The request hides public content and clears the phone. Verify the requester and handle outstanding disputes, records, storage objects and Neon Auth account removal. Final erasure is manual. Review cascades and any chain records involving the account before completing removal.
- Do not enable private review until an approved operator, retention monitoring and access controls are ready. Only the designated operator should use the private bucket for verification. A marketplace moderator role alone does not grant access to ID photos. A request contains a private object prefix in public.verification_requests. Only open requests with expires_at greater than now() and an active profile. Incomplete, expired and withdrawn requests must be skipped. Verify that the same request is still pending when recording a decision. A phone check or swap count alone never grants an ID badge. Remove images on decision and verify scheduled cleanup. Retain an audit record without identity images.
- The share-phone option is off by default. Group administrators see their applicants. Shared membership labels reveal no group name. Only the operator sees verification images. Avoid logging request bodies, credentials or uploaded photos.

## Optional server integrations

Set credentials in the deployment secret store. Never put a secret in a public variable or commit it. Each integration uses SWAPIT_SERVER_DATABASE_URL for the same branch as Neon Auth. Use a backend role with only the necessary rights for profile checks, verification and provider limits. /api/services exposes availability flags only. A configured service still needs an end-to-end test.

| Integration | Server settings and conditions |
| --- | --- |
| SMS | TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_VERIFY_SERVICE_SID. Users explicitly request a code. Verify costs and destination access. |
| Optional AI estimate | ANTHROPIC_API_KEY and ANTHROPIC_MODEL. Only the item title, category and condition are sent on request. |
| Listing gallery | NEON_STORAGE_ENDPOINT, NEON_STORAGE_REGION, NEON_STORAGE_KEY_ID, NEON_STORAGE_SECRET. Use a branch-specific endpoint and the item-photos bucket. The cover stays in Postgres. Without storage configuration, all four compressed JPEGs stay in Postgres. Remove unreferenced public objects during maintenance. |
| ID review | Same storage settings, private swapit-id-review bucket, CRON_SECRET and SWAPIT_ENABLE_PRIVATE_REVIEW=1. Only members with an open listing above the starter limit can submit. The daily cleanup targets documents at least six days old. Check the job and alerts before accepting any uploads. |

The AWS SDK talks to Neon S3-compatible storage. The Neon serverless driver handles server-side verification updates and rate limits. These packages stay on the server. Vitest checks matching, translations and the private review endpoints with a local Postgres fixture and simulated storage. No provider calls are needed for the tests.

## Private verification checks before activation

Keep submissions disabled during setup. Use a private staging bucket and synthetic images for the end-to-end check. Verify that an authenticated member with a qualifying listing can opt in, that an incomplete upload is excluded from the review queue, and that another member cannot see or withdraw the request. Verify the operator can remove both images after approval or rejection. Decisions remain manual.

Withdrawing a request expires it immediately and attempts to delete both images. If storage is unavailable, the expired row remains for the next cleanup run. Monitor the daily job for failures and retry promptly. Keep cleanup and withdrawal configured when pausing new submissions. Never copy identity documents into test fixtures, logs or public listings.
