# SwapIt API reference

[Architecture](README.md) · [Database](../migrations/README.md) · [Service configuration](deployment.md)

The web app uses two interfaces. [Next.js routes](../app/api/) handle anonymous reads and optional server integrations. Signed-in marketplace actions usually call Postgres functions through the Neon Data API. The Expo companion calls the public feed. It does not need a database connection string.

## Search the public feed

The pilot accepts JSON at `POST /api/feed`. This read-only example searches open phone listings.

```sh
curl -fsS 'https://swapit-theta.vercel.app/api/feed' \
  -H 'Content-Type: application/json' \
  --data '{"p_category":"Phones","p_term":"Pixel","p_offset":0,"p_sort":"new"}'
```

The response contains a `data` array. An empty result is `{"data":[]}`. The [listing type](../lib/types.ts) includes `id`, `title`, `wants`, `category`, `area`, `condition`, `est_value_ugx`, `photo` and public member fields. Prices are whole UGX. Allow for missing photos and optional fields.

| Input | Default | Meaning |
| --- | --- | --- |
| `p_term` | Empty string | Case-insensitive search of title, wants, description, category, area and condition. |
| `p_area` | Empty string | Case-insensitive area substring. |
| `p_category` | Empty string | Exact category code. Use Phones, Computers, Electronics, Fashion, Home, Sports or Other. |
| `p_sort` | `new` | Newest first. Use `low` or `high` to order by estimated value. |
| `p_offset` | `0` | Number of rows to skip. |
| `p_id` | `null` | One listing UUID, for a detail lookup. |
| `p_ids` | `null` | List of up to 100 UUIDs. Keep all other filters consistent. |

The function returns up to **13** rows. Render the first **12**. If there is a thirteenth, request the next page at `p_offset + 12`. Deduplicate by ID if new items arrive between requests. The route rejects unknown keys. It always requests the anonymous view, even if the browser is signed in.

## Other public routes

| Method and path | Request | Success |
| --- | --- | --- |
| `POST /api/gallery` | `p_item` listing UUID | `data` contains up to three extra images or relative paths. Read the cover from the feed. |
| `POST /api/member` | `p_id` public member UUID and integer `p_offset` from 0 to 1,000,000 | `data` contains the public profile, up to six listings and up to ten recent reviews, or null for an unavailable profile. |
| `GET /api/services` | No body | Boolean flags for `photos`, `push`, `review`, `sms`, `value` and `verification`, plus `pushKey`. No private credentials. |
| `GET /api/photo/[folder]/[key]` | Storage path from a gallery entry | HTTP 302 to an extra public listing image when storage is configured. |

Public read routes use [lib/neon.ts](../lib/neon.ts) with a separate client. [MarketProvider](../components/Market.tsx) also supports personalised member reads and can fall back to anonymous results for the feed, gallery or public member profile.

## Optional authenticated routes

The [web helper](../lib/optional.ts) sends a Neon session token as `Authorization: Bearer <token>`. [Server authorisation](../lib/services.ts) checks configuration, resolves the active profile via `sw_service_member` and counts uses per member and service. Send JSON for POST. Never send an arbitrary target member or storage prefix to an upload or withdrawal operation.

| Method and path | JSON fields | Result |
| --- | --- | --- |
| `POST /api/photo` | `photo` as a compressed JPEG data URL | `path` for an extra gallery image. The client then saves the gallery. |
| `POST /api/sms` | `action` is `send` or `check`. Checking also takes `code`. | `ok` on success. Uses the phone already saved on the active profile. |
| `POST /api/value` | `title`, `category` and `condition` | Estimated `low` and `high` in whole UGX. Keep manual entry available if the estimate fails. |
| `POST /api/verification` | `level` 2 or 3, `consent` true, `id` as a JPEG data URL and `selfie` for level 3 | `ok` once the request is ready. Requires an eligible open listing above the starter cap. |
| `DELETE /api/verification` | No body | Withdraw the caller’s request. `removed` indicates whether immediate cleanup succeeded. |
| `POST /api/review` | `id` is the review request UUID. `action` is `view`, `verify` or `reject`. | A designated moderator can view images or record a decision after a recent logged view. Self-review is excluded. |
| `POST /api/push` | `action` is `subscribe` or `unsubscribe` with a browser `subscription`, or `deliver` without a target. | `ok` indicates the handler completed. Delivery is best effort and uses server-selected pending alerts. |

**Scheduled maintenance** uses `GET /api/cleanup` with the deployment’s cron bearer secret. It deletes expired private objects and records. Never use it as a health check. See [private review and cleanup](deployment.md#private-review-and-cleanup).

### Handling errors

Most route failures return a short `error` string. Check the HTTP status before decoding a success payload.

| Status | Suggested handling |
| --- | --- |
| 202 | Withdrawal or review decision recorded with document cleanup still pending. Check the cleanup job. |
| 400 | Correct input or inspect the returned validation message. |
| 401 / 403 | Recheck the session, profile, role or eligibility. |
| 404 / 409 | The resource may be unavailable or the action may have already been taken. Refresh state before continuing. |
| 429 | Rate or subscription limit reached. Avoid immediate retries. |
| 503 | Check service configuration and availability. For an uncertain write, reload the current state before retrying. |

## Neon function map

Use the [typed RPC helper](../lib/neon.ts) and [fixture argument map](../scripts/fixtures-core.mjs) alongside the [SQL definitions](../migrations/). The member identity comes from the authenticated session. Application clients do not need direct table writes.

| Purpose | Functions | Key behaviour |
| --- | --- | --- |
| Public reads | `sw_browse`, `sw_member`, `sw_gallery`, `sw_sitemap` | Public listings, public profile details, extra images and indexable listing IDs. |
| Session and profile | `sw_home`, `sw_dashboard`, `sw_publish_profile`, `sw_avatar`, `sw_share`, `sw_deletion_request` | `sw_home` combines the member dashboard with chains, policy, removed listings, moderator flag, alert inbox and pending ID status. |
| Listings and matching | `sw_save_gallery`, `sw_save_item`, `sw_close`, `sw_catalog` | Use `p_id = null` for creation. Edits invalidate pending proposals. Page the catalog with `p_after` set to the last item UUID. |
| Direct proposals | `sw_propose`, `sw_counter`, `sw_decide` | Amount is a whole UGX value. A positive top-up requires `me` or `partner` relative to the new proposer. A counter returns a new ID. Decision actions are `accept`, `decline`, `cancel` and `confirm`. |
| Direct trade details | `sw_live`, `sw_message`, `get_counterpart_contact`, `sw_review` | Accepted conversations poll about every 2.4 seconds while visible. Responses include the latest 50 messages and a five-second typing signal. Phone visibility needs the partner’s consent. Reviews require completion. |
| Three-way exchanges | `sw_chain_start`, `sw_chains`, `sw_chain_act` | Supply the initiator’s listing first. All three approvals reserve the items. All three confirmations complete the trade. |
| Groups and alerts | `sw_groups`, `sw_group`, `sw_read_alerts` | Membership actions are `create`, `join`, `approve`, `decline` and `leave`. Acknowledgements use `p_through`. |
| Reporting and feedback | `sw_flag`, `sw_my_reports`, `sw_feedback` | Report kinds are `item`, `member`, `swap` and `chain`. Feedback is 3–500 characters, limited to one submission per minute. |
| Moderation | `sw_moderate`, `sw_operations`, `sw_inspect`, `sw_manage` | Staff checks happen in the database. Use the [operator guide](operations.md) for decisions and conflicts. |
| Server integration | `sw_service_member` | Resolve the active member, public folder ID and high-value eligibility from a session. |

Earlier callers may use `sw_offer`, `sw_rate` or `sw_report`. New work should use `sw_propose`, `sw_review` and `sw_flag`. Always pass the six-digit handover code as text so a leading zero survives. The internal `sw_act` function is not a client entry point.
