<img src="public/swapit-logo.svg" width="221" height="60" alt="SwapIt">

# SwapIt Uganda

SwapIt helps adults in Uganda exchange goods in person. List what you have, describe what you want and find a direct trade or a three-person exchange. The web app supports English and Luganda.

**[Open the marketplace](https://swapit-theta.vercel.app/) · [Post an item](https://swapit-theta.vercel.app/post) · [My swaps](https://swapit-theta.vercel.app/swaps) · [Admin dashboard](https://swapit-theta.vercel.app/admin)**

## Kampala pilot

**Listings are free.** Members can [preview proposed prices](docs/marketplace.md#pilot-prices-and-feedback) and send feedback. SwapIt collects no payments, deposits or subscription fees. Any cash top-up is an agreement between the people trading.

The default limit is **UGX 300,000 per item and per top-up** whenever any participant has fewer than three completed swaps. A more expensive item can still be listed. See [why a visible listing may be ineligible](docs/marketplace.md#why-an-offer-may-be-blocked).

| What you can do | Where to start |
| --- | --- |
| Add up to four photos, update a listing or change your profile picture | [Member guide](docs/marketplace.md#post-and-edit-photos) |
| Find a match, negotiate a top-up, chat and confirm a handover | [Trading walkthrough](docs/marketplace.md#make-a-direct-swap) |
| Review listings and reports, manage holds and change the starter limit | [Moderator guide](docs/operations.md) |
| Run a demo, work on translations or test a change | [Developer guide](CONTRIBUTING.md) |
| Set up Neon, deploy to Vercel or enable optional services | [Deployment](docs/deployment.md) · [Database migrations](migrations/README.md) |
| Understand how the website and companion use the backend | [Architecture](docs/README.md) · [API reference](docs/api.md) |
| Test Android and iOS builds | [Mobile companion](mobile/README.md) |

## Try a trade locally

Use Node.js 24 and npm. The demo creates a sample marketplace in your browser. You can run it without a Neon account or API keys.

```sh
git clone https://github.com/lumuxav/swapit.git
cd swapit
npm ci
npm run demo
```

Open [127.0.0.1:3100](http://127.0.0.1:3100). As **Amina**, open **Matches** and offer the iPhone 13 Pro for Joel’s MacBook Air M1. Switch **Demo member** to **Joel**, open **My swaps** and make a counteroffer. Switch back to Amina and open **My swaps** to review it. **Ruth** can open the demo admin dashboard.

Use fictional details throughout. Demo members have simulated trade history. A fresh live account starts with the starter limit.

## Release status

| Area | Pilot scope |
| --- | --- |
| Web | Next.js on Vercel with Neon Auth, Postgres and the Neon Data API. Includes groups, saved listings, in-app alerts, direct chat, ratings and reporting. |
| Photos | Compressed listing and profile photos work with Postgres alone. Optional object storage handles additional gallery images. |
| Optional services | SMS, AI estimates, private ID review and device alerts need separate setup. [Configuration flags](https://swapit-theta.vercel.app/api/services) show which integrations are configured. |
| Phones | Install the web app from the site footer. The Expo companion opens account and trading actions in the browser. Store distribution is pending. |
| Wider rollout | [Pilot and launch checklist](docs/operations.md#before-a-wider-launch) covers real-world testing, support, translation review and privacy decisions. |

Read [Privacy & safety](https://swapit-theta.vercel.app/privacy) before trading. Report a suspicious listing or handover inside SwapIt. Keep phone numbers, identity documents, codes and private conversations out of GitHub issues.
