# SwapIt

SwapIt is a mobile-first barter web app for Uganda. It helps people swap goods of similar value without money, starting with phones, electronics, and clothes.

> SwapIt connects people and does not guarantee swaps. Inspect before you swap.

## Stack

- **Framework:** Next.js (App Router, TypeScript)
- **Styling:** Tailwind CSS v4 (system font stack, no `next/font/google`)
- **Backend:** Neon Free (`@neon/neon-js` using Managed Better Auth + Neon Data API on Postgres)
- **Hosting:** Vercel (Framework Preset: **Next.js**)

## Neon Setup

1. Create a new project in the Neon Console (e.g. `swapit`).
2. Go to **Postgres database → Data API**, keep **Use Managed Better Auth** checked (this enables both Managed Better Auth and the Data API), and enable it.
3. Run `migrations/001_phase1_neon.sql` in the Neon **SQL Editor**, then click **Refresh schema cache** on the Data API page.
4. Copy the **Auth URL** and **Data API URL** from the Neon Console.

## Environment Variables

Copy `.env.example` to `.env.local` for local development, and add the same two variables in Vercel (**Settings → Environment Variables**):

```bash
NEXT_PUBLIC_NEON_AUTH_URL=https://ep-your-project.neonauth.region.aws.neon.tech/neondb/auth
NEXT_PUBLIC_NEON_DATA_API_URL=https://ep-your-project.apirest.region.aws.neon.tech/neondb/rest/v1
```

Never commit real `.env` files, database passwords, or secret keys to Git.

## Local Setup

```bash
npm install
npm run dev
```

To verify a production build before pushing:

```bash
npm run build
```

## Build Phases

- **Phase 1 (Complete — migrated to Neon):** Foundation — layout & navigation, home feed of open items with search (Has/Wants cards), sign-up & login, post-an-item form (area prefilled from profile), email confirmation messaging.
- **Phase 2:** Items (compressed photos via Neon Object Storage, categories, detail page, edit/close, my items).
- **Phase 3:** Profiles & trust (`public_profiles`, trust badges, ratings).
- **Phase 4:** Swaps (propose, accept/decline, meetup spot, 6-digit swap code, phone reveal, top-up record).
- **Phase 5:** Matching (`/matches`, `lib/matching.ts` + Vitest tests, 3-way chains).
- **Phase 6:** Safety (reports, auto-freeze trigger, new-account limits, `/privacy`, consent & 18+ checkboxes).
- **Phase 7:** Later (groups, ID verification, WhatsApp links after acceptance, alerts, SMS verification, AI fair-value suggestions, Luganda).

## Legal / Launch Reminder

- Before launching publicly in Uganda, register with the **Personal Data Protection Office (PDPO)** under the Data Protection and Privacy Act, 2019.
