# SwapIt mobile companion

[Web project](../README.md) · [Public feed](../docs/api.md#search-the-public-feed) · [Pilot guide](../docs/marketplace.md)

This Expo project provides a native catalogue for Android and iOS. It is separate from the installable web app. The public pilot is at [swapit-theta.vercel.app](https://swapit-theta.vercel.app/).

| In the companion | Opens on the website |
| --- | --- |
| Search by item, requested goods or area | Sign in and edit a profile |
| Select a category, pull to refresh and load more | Post and edit listings, upload photos |
| Inspect the cover, description, value and wants | Propose, negotiate and complete a swap |
| Switch between English and Luganda or share a link | My swaps and other protected actions |

## Run from source

Use Node.js 24 and npm. From the repository root run

```sh
cd mobile
npm ci
npm start
```

Open the project with a compatible Expo development environment or a configured simulator. For a local native build, use `npm run android` with an Android toolchain or `npm run ios` on a Mac with Xcode. Generated platform directories, dependencies and signing files stay out of Git.

The `site` constant in [index.js](index.js) points to the live pilot. It controls both the feed and website links. Web `.env.local` values do not change this client. For staging, point that constant at an accessible HTTPS staging origin for the test and check the diff before committing. The browser-only PGlite demo cannot serve a shared mobile database.

## Check both bundles

From `mobile/` run

```sh
npm run bundle
```

The [bundle script](package.json) exports JavaScript for both platforms to `dist/`. A successful export checks bundling. It does not produce a signed APK, Android App Bundle or iOS archive.

## Device checklist

- [ ] Confirm the correct origin and that the first page displays up to 12 items. Scroll, load more and refresh without duplicates.
- [ ] Type a query, change the area and switch categories quickly. Check that the latest results win. Test no results and retry after losing the network.
- [ ] Open a listing with and without a cover. Inspect long titles, prices and descriptions on a small screen in both languages.
- [ ] Preview a share and confirm the public item link. Dismiss the share sheet without sending a message.
- [ ] Check that **Post**, **My account**, **My swaps** and the offer action open the correct web pages. Verify the return path after sign-in with staging accounts.

## Distribution

The Android package and iOS bundle identifier in [app.json](app.json) are provisionally `app.swapit.uganda`. The app uses the shared SwapIt wordmark, an opaque launcher icon and a separate Android adaptive foreground. Regenerate these from the repository root with `node scripts/brand.mjs`. Before publishing, confirm identifier ownership, icon rendering on devices, permissions and privacy disclosures. Test release builds on real devices, sign them in the appropriate developer accounts and complete each store’s review process. The repository contains source for the companion. No store download is advertised.
