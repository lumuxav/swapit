# Deploying SwapIt

[Project home](../README.md) · [Database](../migrations/README.md) · [API reference](api.md) · [Operations](operations.md)

The pilot runs at [swapit-theta.vercel.app](https://swapit-theta.vercel.app/). Keep the Vercel project rooted at the repository root. The [Expo companion](../mobile/README.md) has a separate build.

## Environments

| Mode | How to select it | What to expect |
| --- | --- | --- |
| Local demo | `npm run demo` | Sample members and a browser-local database on port 3100. |
| Local development | `npm run dev` with `.env.local` | Actual sign-in and data from the configured development branch. |
| Vercel preview | Default preview build | Sample data, demo member selector and indexing disabled. |
| Connected staging | `SWAPIT_PREVIEW_LIVE=1` on a preview with isolated Neon endpoints | Real requests to staging. Use separate credentials, storage and test accounts. |
| Production | Vercel production build | Live data, normal sign-in and public listing metadata. |

[Next configuration](../next.config.mjs) sets `NEXT_PUBLIC_SWAPIT_DEMO` during build. [The prebuild script](../scripts/demo.mjs) stages the sample runtime when required. Keep production credentials outside sample previews. The local `npm run demo` command sets `SWAPIT_LOCAL_DEMO` for its own process. A browser demo does not disable every server route in a deployment.

## Environment settings

Use [.env.example](../.env.example) as a template. Store local values in the ignored `.env.local` and deployed values in the corresponding Vercel environment. Keep all secrets server-side. Use a fresh deployment after changing settings. Review the exact checks in [lib/services.ts](../lib/services.ts).

### Core web app

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_NEON_AUTH_URL` | HTTPS Auth URL from the target Neon branch, including the database and Auth path. |
| `NEXT_PUBLIC_NEON_DATA_API_URL` | HTTPS Data API base for the same branch and database, ending in `/rest/v1`. |
| `NEXT_PUBLIC_SITE_URL` | Public origin used by metadata and the sitemap. Defaults to `https://swapit-theta.vercel.app`. |

The two public Neon values are endpoint URLs. Never place a Postgres connection string or credentials in them. The [client](../lib/neon.ts) rejects placeholder, non-HTTPS or credential-bearing endpoints.

### Optional services

All integrations below also require `SWAPIT_SERVER_DATABASE_URL` for the same branch as Auth. Use a dedicated backend role with the permissions needed by the enabled routes, including their rate-limit records. Check table grants, sequences and row-level policies using that role on staging.

| Capability | Additional variables | Test before enabling for members |
| --- | --- | --- |
| Twilio Verify | `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_VERIFY_SERVICE_SID` | Confirm the test destination, provider costs and explicit consent. Check a valid code, expired code and a phone change. |
| Anthropic estimate | `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL` | Use fictional item details. Verify a whole-UGX range and the manual fallback when no range is available. |
| Extra gallery storage | `NEON_STORAGE_ENDPOINT`, `NEON_STORAGE_REGION`, `NEON_STORAGE_KEY_ID`, `NEON_STORAGE_SECRET` | Use the branch’s HTTPS object storage endpoint. Check a four-photo listing, edit and anonymous gallery read. |
| Private ID review | Storage variables plus `CRON_SECRET`, `SWAPIT_ENABLE_PRIVATE_REVIEW` set to `1`, and `SWAPIT_REVIEWER_PUBLIC_IDS` | Complete the checks below with synthetic documents. |
| Web push | `WEB_PUSH_PUBLIC_KEY`, `WEB_PUSH_PRIVATE_KEY`, `WEB_PUSH_CONTACT` | Use a matching VAPID key pair and contact subject. Test opt-in, receipt of a generic alert, opt-out and the in-app inbox. |

[GET /api/services](https://swapit-theta.vercel.app/api/services) returns configuration flags and, when enabled, the public push key. A true flag means the required settings are present. Test the actual integration separately. The browser caches the flags for the page session.

### Photos without object storage

**`photos: false` still supports four listing photos.** The first JPEG stays in `items.photo`. Without separate storage, the other three stay in `listing_images.photos` as data URLs. Public profile pictures also stay in Postgres.

When storage is configured, new extra photos go through the `item-photos` bucket and the public redirect route. Existing embedded images do not automatically move. Keep old paths readable when changing providers. Review and remove unreferenced public objects separately. Hiding a listing does not revoke a previously shared object URL.

### Private review and cleanup

1. Start with `SWAPIT_ENABLE_PRIVATE_REVIEW=0`. Set up the separate **private** `swapit-id-review` bucket. Confirm an anonymous client cannot retrieve a test object. Never use the listing bucket for documents.
2. Appoint trained moderators and set `SWAPIT_REVIEWER_PUBLIC_IDS` to a comma-separated list of their lowercase public profile UUIDs. Check the actual assignment on the target branch. At least one correctly shaped UUID enables the configuration check, which cannot establish that a real reviewer is available.
3. Configure `CRON_SECRET` and confirm the [scheduled route](../vercel.json) is called with its bearer credential. The daily schedule is `10 2 * * *`. With storage configured, [cleanup](../app/api/cleanup/route.ts) accesses the private bucket even if new ID submissions are paused. Monitor the job whenever storage is enabled.
4. On staging, enable review and use synthetic images with a qualifying open listing above the cap. Test consent, withdrawal, expiry, reviewer access, a forbidden self-review, a decision and failed-removal recovery. Check that ordinary moderators cannot retrieve images without the server allowlist.
5. Confirm the operator’s privacy and retention process before enabling production submissions. A pending request expires six days after creation. A decision or withdrawal first expires the request, then attempts removal. HTTP 202 indicates cleanup still needs attention.

The job retries expired records older than five minutes and scans for private objects at least six days old. Check the actual result and any remaining expired records. The `deleted` count alone is insufficient. If cleanup fails, pause new submissions, preserve storage and cleanup access, fix the cause and confirm removal. The [privacy notice](../app/privacy/page.tsx) describes scheduled removal within seven days.

## Release and recovery

1. Run the [developer checks](../CONTRIBUTING.md#run-checks) in a clean checkout. Validate auth and connected services against staging. Rehearse any [pending migrations](../migrations/README.md) and record a recovery point.
2. Confirm that the Vercel project points at `lumuxav/swapit`, production branch `main` and the intended environment. Check the origin in Neon Auth, including the `/account` return flow. Apply only pending, compatible migrations before code that needs them.
3. Deploy the reviewed commit. Verify the deployment status for that exact commit. Open the existing public address in a signed-out browser and check the feed, one listing, language switch, [sitemap](https://swapit-theta.vercel.app/sitemap.xml) and service flags.
4. With authorised test accounts on staging, verify sign-in, posting and editing photos, a reciprocal offer, counteroffer, cancellation and role separation. Confirm disabled integrations do not prevent core trading. Check the install prompt and offline notice on a supported device.
5. Record the release commit, database version, tests and disabled services. Keep the [wider launch checklist](operations.md#before-a-wider-launch) separate from deployment success.

For a web regression, identify the last working deployment and confirm compatibility with the current schema before restoring it. A web rollback leaves database migrations and storage changes in place. For a data issue, preserve the affected branch, investigate on a recovery copy and compare trades created since the recovery point before selecting a repair. Do not replay old migrations over live data.

## Troubleshooting

| Symptom | First check |
| --- | --- |
| Sample accounts on a connected preview | Inspect the build-time preview flag and redeploy with dedicated staging URLs. |
| “Live service is not configured” | Check the two public endpoint values, target environment and build. |
| “Marketplace update pending” | Confirm the migration, function signature, grants and selected branch. Request a Data API schema refresh after the migration commits. |
| User signed up but has no trading profile | Complete email verification if prompted, sign in and save the profile with consent. |
| An API flag is enabled but the action fails | Check the branch, provider settings, backend role and redacted route logs. Never log tokens or request bodies. |
| Direct link opens a different host | Check the public origin, Neon Auth settings and the mobile `site` constant together. |
