# SwapIt documentation

[Project home](../README.md) · [Open the pilot](https://swapit-theta.vercel.app/)

| I want to… | Guide |
| --- | --- |
| Post an item, understand eligibility or complete a swap | [Member walkthrough](marketplace.md) |
| Run the pilot, handle disputes or process account requests | [Operations](operations.md) |
| Start a local copy, change code or run tests | [Contributing](../CONTRIBUTING.md) |
| Configure environments, providers and releases | [Deployment](deployment.md) |
| Install or verify the database | [Migration guide](../migrations/README.md) |
| Call the feed, understand permissions or add a route | [API reference](api.md) |
| Test the Android and iOS companion | [Mobile README](../mobile/README.md) |

## How a request reaches the database

The web app uses the Next.js App Router, React and TypeScript. The Expo companion uses the public feed. Postgres enforces the rules for every participant, including when two offers compete for the same listing.

```mermaid
flowchart TD
  Web["Web browser"] -->|"Sign in"| Auth["Neon Auth"]
  Web -->|"Public reads"| Routes["Next.js public routes"]
  Expo["Expo companion"] -->|"Search and listings"| Routes
  Routes -->|"Anonymous calls"| Data["Neon Data API"]
  Web -->|"Member calls with session"| Data
  Data --> DB["Neon Postgres"]
  Web -->|"Optional actions"| API["Server routes"]
  API -->|"Validate member"| Data
  API -->|"Limits and decisions"| DB
  API --> Providers["Storage, SMS, estimates and push"]
  Demo["Local demo or sample preview"] --> Local["PGlite in browser storage"]
```

### Where to look in the code

| Area | Entry points | Responsibility |
| --- | --- | --- |
| App and session | [Layout](../app/layout.tsx), [MarketProvider](../components/Market.tsx), [Neon client](../lib/neon.ts) | Load the session, profile, alerts and proposals. Route anonymous reads and refresh signed-in state on focus and roughly every 30 seconds while visible. |
| Discovery | [Feed](../components/ItemFeed.tsx), [matches](../app/matches/page.tsx), [matching](../lib/matching.ts) | Search open listings and suggest reciprocal pairs or three-way cycles. |
| Photos | [Post form](../app/post/page.tsx), [compression](../lib/photo.ts), [gallery](../components/Gallery.tsx) | Re-encode photos as JPEG, save the cover and gallery, display full-screen views. |
| Trades | [My swaps](../app/swaps/page.tsx), [negotiation](../components/Negotiation.tsx), [chains](../components/Chain.tsx) | Manage proposals, direct chat, reservations, confirmations and ratings. |
| Moderation | [Admin](../app/admin/page.tsx), [operations](../components/Operations.tsx), [pilot migration](../migrations/008_pilot.sql) | Review safety reports, manage access and listing visibility, inspect aggregate activity and record staff actions. |
| Optional services | [Server configuration](../lib/services.ts), [browser client](../lib/optional.ts), [routes](../app/api/) | Advertise capabilities, authenticate requests and keep service credentials on the server. |
| Localisation | [Language controls](../components/Language.tsx), [Luganda dictionary](../lib/luganda.ts) | Switch interface text and translate known notifications and errors. |
| Web installation | [Manifest](../app/manifest.ts), [install controls](../components/Install.tsx), [service worker](../public/sw.js) | Offer installation, show an offline notice and receive optional device alerts. |
| Search visibility | [Robots rules](../app/robots.ts), [sitemap](../app/sitemap.ts), [listing metadata](../app/item/%5Bid%5D/layout.tsx) | Publish the home page, privacy page and eligible public listing links. |

## Matching and eligibility

The matches page fetches catalog rows in batches of 250. The client indexes title and category words, recognises some Luganda equivalents and checks explicit iPhone, Pixel and Galaxy model requests. It looks for two-way interest and three-person cycles, with up to 60 cycle suggestions. A suggestion does not reserve anything.

There are two independent value checks. The interface warns when the difference exceeds 30% of the lower value. The database enforces the configured starter limit when proposals are made and accepted. A participant with fewer than three completed trades remains subject to the limit unless the verified exception is enabled and they meet both checks.

## Direct proposal lifecycle

```mermaid
stateDiagram-v2
  [*] --> Pending
  Pending --> Declined: Recipient declines
  Pending --> Replaced: Recipient counters
  Replaced --> Pending: New proposal with reversed roles
  Pending --> Cancelled: Withdrawal or listing edit
  Pending --> Accepted: Recipient accepts
  Accepted --> Cancelled: Cancel before first confirmation
  Accepted --> Complete: Both members confirm
  Accepted --> OnHold: A participant reports the swap
  OnHold --> Accepted: Hold cleared after review
```

**Replaced** describes a declined row and a new linked proposal. **OnHold** describes an accepted trade with a dispute timestamp. Neither label is stored as a direct swap status. A three-person trade has its own approval and confirmation lists. See the [database guide](../migrations/README.md) for the functions involved.

## What persists

- **Browser storage** holds the language choice and saved listing IDs. The demo also stores its own database in IndexedDB and its selected actor in session storage. The web service worker caches the offline document and icon.
- **Neon** stores profiles, listings, the trade history, images, groups, messages, reports, reviews and alerts. The public member ID differs from the authentication ID.
- **Optional storage** separates public extra listing photos and private review documents. The scheduled cleanup covers the private review bucket. Public photo maintenance is a separate operator task.
- **The phone companion** reads the public feed and hands protected actions to the website. Its language control is independent of the website’s stored preference.
