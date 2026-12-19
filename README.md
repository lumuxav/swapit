# SwapIt

SwapIt is a mobile-first barter web app for Uganda. It helps people swap goods of similar value without money, starting with phones, electronics, and clothes.

> SwapIt connects people and does not guarantee swaps. Inspect before you swap.

## Stack

- **Framework:** Next.js (App Router, TypeScript)
- **Styling:** Tailwind CSS v4 (system font stack, no `next/font/google`)
- **Backend:** Supabase (`@supabase/supabase-js` for Auth and Postgres)
- **Hosting:** Vercel (Framework Preset: **Next.js**)

## Environment Variables

Copy `.env.example` to `.env.local` for local development, and add the same two variables in Vercel (**Settings → Environment Variables**):

```bash
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

Never place a Supabase **secret** key in client code, in any `NEXT_PUBLIC_` variable, or in Git.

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

- **Phase 1 (Complete):** Foundation — layout & navigation, home feed of open items with search (Has/Wants cards), sign-up & login, post-an-item form (area prefilled from profile), email confirmation messaging.
- **Phase 2:** Items (compressed photos via Storage, categories, detail page, edit/close, my items, `owner_id NOT NULL`).
- **Phase 3:** Profiles & trust (`public_profiles`, trust badges, ratings).
- **Phase 4:** Swaps (propose, accept/decline, meetup spot, 6-digit swap code, phone reveal, top-up record).
- **Phase 5:** Matching (`/matches`, `lib/matching.ts` + Vitest tests, 3-way chains).
- **Phase 6:** Safety (reports, auto-freeze trigger, new-account limits, `/privacy`, consent & 18+ checkboxes).
- **Phase 7:** Later (groups, ID verification, WhatsApp links after acceptance, alerts, SMS verification, AI fair-value suggestions, Luganda).

## Legal / Launch Reminder

- Before launching publicly in Uganda, register with the **Personal Data Protection Office (PDPO)** under the Data Protection and Privacy Act, 2019.
- Leave the existing Supabase `rls_auto_enable` function untouched.
