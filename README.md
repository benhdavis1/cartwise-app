# Cartwise (iPhone test app)

Cartwise plans a week of meals for a household, picks the cheapest one to three grocery
stores near any US ZIP code or city, builds the shopping list, and can clip a store's digital
coupons inside the shopper's own signed-in store account.

This is a test build made with Expo (React Native). It runs on an iPhone through the free
Expo Go app. Nothing is sent to a Cartwise server: settings, prices and the plan stay on the phone.

## Try it on an iPhone (free, about 15 minutes the first time)

You need a Mac or PC on the same Wi-Fi as the iPhone.

1. On the iPhone, install **Expo Go** from the App Store and sign in with a free Expo account (make one in the app).
2. On the computer, install **Node.js** (the "LTS" download from nodejs.org).
3. Put this `cartwise-app` folder on the computer.
4. Open Terminal in that folder and run these, signing in with the same Expo account at the login step (on iPhone, Expo Go only opens the project when both are signed in):
   ```
   npm install
   npx expo login
   npx expo start
   ```
5. A QR code appears. Point the iPhone's Camera at it and tap the banner. Cartwise opens in Expo Go.

The computer has to stay on with that window open while you use the app this way.
A home-screen app that works on its own needs TestFlight, which needs an Apple Developer
account ($99 a year).

## What's in the app

| Screen | What it does |
| --- | --- |
| Setup | Any US ZIP or city, household size, budget, meals, diet, stores per trip. A Chicago sample area is optional. |
| Home | Budget ring, money left, cost per serving, the trip (stores in driving order with cost per store), how much is estimated, and a checked-prices-only comparison. |
| Meals | The week, meal by meal. Tap to see how to make it, or swap it for another that fits the diet. |
| List | Items by store and aisle, check off as you shop, type the shelf price, mark "already have", or never use an item. Share the list as text. |
| Stores | Change location, turn stores on or off, warehouse club membership, price level and price source for each store, Clip all for supported chains. |
| You | Household, budget, variety, diet, trip settings, start over. |
| Clip all | The store's own coupon page inside the app. You sign in there; Cartwise taps each Clip button about once a second until done or you tap Stop. |

### Where prices come from

Every price is labeled:

- **checked**: read for that exact store (the sample area's Jewel-Osco and the Mariano's reference basket, both Dec 4, 2026);
- **yours**: typed by you from the shelf;
- **estimate**: the reference price times the chain's price level. Levels marked as survey levels come from Consumers' Checkbook; the rest are rough guesses.

Live prices (for example the free Kroger Products API, which covers every Kroger banner) are the next step; see the product plan.

### Nationwide

- A ZIP or city is turned into a map point with OpenStreetMap Nominatim, and supermarkets around it come from OpenStreetMap Overpass (6 km, widening to 15 km if fewer than 4 are found). Both are free for light use only; a launch needs a paid places provider.
- 59 chains are recognised (`src/data/chains.ts`): national ones (Walmart, Target, ALDI, Costco, Whole Foods, Trader Joe's, Lidl, Sam's Club), the Kroger banners, the Albertsons banners, and big regional chains (H-E-B, Publix, Wegmans, Hy-Vee, Meijer, Food Lion, Giant, ShopRite, WinCo and more). Unknown stores get average prices.
- Clip all works on every Kroger-family banner (18 banners: Kroger, Mariano's, Ralphs, Fred Meyer, King Soopers, Fry's, Smith's, Dillons, QFC, Pick 'n Save, Baker's and more) and every Albertsons-family banner (12 banners: Jewel-Osco, Safeway, Albertsons, Vons, Acme, Shaw's, Tom Thumb, Randalls, Carrs, Haggen and more), because each family shares one coupon page design.

### Clip all: what it does and doesn't do

- It opens the store's own coupon page. You sign in on that page; Cartwise never sees, fills or saves your password.
- It shows the site you're on, and warns you if a page isn't the store's own site.
- It only taps buttons labeled Clip (or similar), only after you tap Clip all. It clips as it goes at a human pace, about one a second, pressing Load more for you, stops at 1,000 per run, and at the end checks each one really shows Clipped.
- If the store shows a sign-in page or a "prove you're human" check, it stops and hands it to you.
- Store terms may not allow automated clipping, and store sites change. This is a prototype; it has been tested against mock pages, not yet against the live Jewel-Osco and Mariano's sites, which needs a real signed-in account on a phone.

## For developers

```
npm install
npm test            # 18 tests: planner, nationwide store parsing, chain matching, Clip all on mock pages
npm run typecheck
npx expo start      # dev server for Expo Go
npx expo export --platform ios   # check the iPhone bundle builds
```

- Expo SDK 58, React Native 0.88, TypeScript. No router, no native modules beyond what Expo Go bundles (`react-native-webview`, `react-native-svg`, `@react-native-async-storage/async-storage`, `react-native-safe-area-context`), so it runs in Expo Go without a custom build.
- `src/lib/planner.ts` is the planning engine as pure functions (meals, packs, store combinations, drive order). It can move to a server unchanged.
- `src/lib/location.ts` is store search; `src/lib/clip.ts` is the in-page clipping script; `src/screens/` are the screens.
- Web preview: `npx expo start --web` (Clip all needs a phone).

Store list data © OpenStreetMap contributors (ODbL).
