# SwapIt database migrations

[Deployment](../docs/deployment.md) · [API reference](../docs/api.md) · [Project home](../README.md)

These files describe the application schema on Neon Postgres. The web build does not apply migrations. The demo and automated tests initialise a separate PGlite database.

## Install or upgrade

1. Confirm the target project, branch, database and owning role. Use an isolated branch for rehearsal. Before changing production, identify a recovery point and verify that the previous app can run against the new schema.
2. Configure Neon Auth and the Data API for that branch. The SQL expects `neon_auth."user"`, `auth.uid()`, the `anonymous` and `authenticated` roles, and permission to create objects in `public`. The Auth user ID must be a UUID.
3. Check the release record and the existing objects. This repository has no migration history table. On a **fresh** database run all eight files in order. For an installation already through 007, apply **only 008**. If 008 is already installed, skip it.
4. Use the same database owner to run each file as a complete SQL script. Respect its transaction boundaries. Stop on error and inspect the cause before continuing. Splitting a PL/pgSQL function at each semicolon will break it.
5. Record the files, branch, Git commit and result. The last migration requests a Data API schema refresh. Verify the new functions through the intended branch before deploying dependent UI changes.

| Order | Script | What it introduces |
| --- | --- | --- |
| 001 | [Phase 1](001_phase1_neon.sql) | Profiles, items, initial grants and row-level policies |
| 002 | [Marketplace](002_marketplace.sql) | Listing fields, direct offers, reservations, messages, ratings and restricted writes |
| 003 | [Profiles](003_profiles.sql) | Public UUIDs, profile status, completed counts and written reviews |
| 004 | [Handovers](004_handovers.sql) | Six-digit confirmation, direct top-ups and opt-in partner contact |
| 005 | [Matching](005_matching.sql) | Catalog reads, three-member proposals, reservation and confirmation |
| 006 | [Safety](006_safety.sql) | Safety reports, freezes, chat checks, deletion requests and trade limits |
| 007 | [Community](007_community.sql) | Groups, gallery photos, alerts, moderator roles, verification requests and provider limits |
| 008 | [Pilot](008_pilot.sql) | Revised trade terms, typing state, profile photos, review queues, settings, feedback, audit, push subscriptions and sitemap |

Later migrations replace earlier function bodies. For example, 006 introduced the starter rule and 008 reads its value from `market_settings`. Read the last definition and the earlier grants together.

## Read-only checks

Run these queries as an operator on the target branch. They return no member details. The first query checks prerequisites, then looks for markers of later changes. An object’s presence alone cannot prove that a migration completed.

```sql
select current_database() as database_name,
       to_regclass('neon_auth."user"') as auth_users,
       to_regprocedure('auth.uid()') as auth_uid,
       to_regclass('public.verification_requests') as community_marker,
       to_regclass('public.market_settings') as pilot_marker,
       to_regprocedure('public.sw_sitemap()') as sitemap;
```

After 008, the settings query should return one row. On a fresh install the cap is 300000 and both switches are false. Operator changes can legitimately produce different values.

```sql
select starter_cap, allow_verified, screen_listings
from public.market_settings;

select has_function_privilege(
         'anonymous', 'public.sw_sitemap()', 'EXECUTE'
       ) as guest_can_read_sitemap,
       has_function_privilege(
         'anonymous', 'public.sw_manage(text,uuid,text,integer,boolean,boolean)', 'EXECUTE'
       ) as guest_can_manage,
       has_table_privilege(
         'authenticated', 'public.push_devices', 'SELECT'
       ) as direct_device_read;
```

Expected permissions are `true`, `false` and `false` respectively. Then run [the role and workflow tests](../CONTRIBUTING.md#run-checks). The fixture uses local Auth stand-ins, so also verify guest browsing and a signed-in profile on staging.

## Data and access model

| Area | Main tables | Important relationship |
| --- | --- | --- |
| Identity | `profiles`, `moderators` | `profiles.id` is the internal Auth UUID. `profiles.public_id` is used in public profile links and the reviewer allowlist. `moderators.member` uses the internal ID. |
| Listings | `items`, `listing_images` | The cover is in `items.photo`. Up to three extra images or storage paths belong to the listing. |
| Direct trades | `swaps`, `swap_messages`, `swap_ratings` | The two participants confirm independently. A counteroffer points to the superseded proposal through `counter_of`. |
| Three-person trades | `swap_chains` | Member and item positions describe the cycle. Separate arrays track approvals and confirmations. |
| Community | `groups`, `group_members`, `alerts` | Membership approval is scoped to a group. Each inbox is scoped to its recipient. |
| Moderation | `safety_reports`, `market_settings`, `market_audit`, `pilot_feedback` | Reports can pause a handover. Staff decisions, policy settings and member feedback have separate records. |
| Services | `provider_limits`, `verification_requests`, `push_devices` | Server routes enforce service access. Private image bytes stay outside the verification table. |

Row-level security applies alongside explicit grants. Members can read their own profile and permitted listing fields under the policies. App writes use functions with participant or moderator checks. Keep the role checks, fixed search paths and explicit grants when changing these functions. Use `sw_decide` for direct confirmations. The older `sw_act` is internal.

## Adding a migration

- Add the next numbered SQL file and document its rollout and recovery implications here. Preserve already-applied history.
- Append the name in [test fixtures](../scripts/fixture.mjs), [preview asset copying](../scripts/demo.mjs) and [preview initialisation](../scripts/preview-runtime.mjs). Bump the preview IndexedDB name for a schema change so earlier demo data cannot mask it.
- Add new preview calls and their argument order to [fixtures-core.mjs](../scripts/fixtures-core.mjs). Align [web types](../lib/types.ts), [translations](../lib/luganda.ts) and [API docs](../docs/api.md).
- Test the fresh schema and an upgrade from the previous version. Exercise competing offers and forbidden roles as appropriate. Never insert demo accounts or artificial trade counts into a live branch.
