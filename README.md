# Cartwise (iPhone test app)

Cartwise plans a week of meals for a household, picks the cheapest one to three grocery
stores near any US ZIP code or city, builds the shopping list, and opens each store's coupon page with your list on top
so you can clip the coupons that match.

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
| Setup | Use my location or any US ZIP or city, household size, budget, stores you like and stores per trip, meals, diet, foods you skip, meals you love, every-week staples, and a weekly reminder day and time. All of it can be changed later under You. A Chicago sample area is optional. |
| Home | Today: what's on the plan today (tap for how to make it) and tomorrow's dinner. What you've spent: log each trip's total (store and amount), see this week against the budget and plan, the month so far, past weeks and how far under budget you've stayed. A "Time to plan this week" card on your planning day (or when you tap the weekly reminder): one tap saves last week and starts a new list with your staples, with fresh meals or last week's meals. Budget ring, money left, cost per serving, the trip (stores in driving order with cost per store), the cheapest way to split the same week across 1, 2 or 3 stores with what each saves, how much is estimated, and a checked-prices-only comparison. |
| Meals | Each day shows its real date, and today is marked. Mark any meal as eating out and the list leaves out what it would have needed. Less cooking: 1 to 3 leftovers nights a week (the night before's dinner, cooked double) and "lunch is last night's dinner". Star a meal as a favorite. Use what you have: meals that use up the pantry, one tap to plan. Dinners from this week's sales: dinners ranked by how much of them is on sale at your stores (or by cost per serving when there are no sale prices yet); pick some and their ingredients go on the list. Then the week, meal by meal: tap to see how to make it, or swap it for another that fits the diet. |
| List | Start shopping: a store-by-store, aisle-by-aisle view with big tick boxes, a running cart total against the store and the week's budget, a price check on any item (good, normal or high against the usual price), a which-pack-is-cheaper calculator, and log the receipt total when done. Log what you paid. Pantry (what's at home, used first so you buy less; leftovers from a week's packs move in when you start the next week). Items by store and aisle, check off as you shop, type the shelf price, mark "already have", or never use an item. Staples (bought every week, whatever the meals). Your own items: anything beyond the groceries Cartwise plans with (paper towels, coffee, a favorite brand), with an optional price that counts toward the total, sorted by aisle, once or every week. Sale tags, Send list (the whole list as a text message by store and aisle with tick boxes, for Messages or anywhere), and Start next week. |
| Stores | Change location, turn stores on or off, warehouse club membership, price level and price source for each store, and a Coupons button for supported chains. |
| You | Location, weekly reminder, stores you like, meals you love, staples, foods you skip, household, budget, variety, diet, trip settings, past weeks (plan the same meals again), staple suggestions from what you check off, start over. |
| Coupons | The store's own coupon page inside the app, with your list for that store shown on top. You sign in there and tap Clip yourself on the coupons that match. |

### Where prices come from

Every price is labeled:

- **checked**: read for that exact store (the sample area's Jewel-Osco and the Mariano's reference basket, both Dec 4, 2026);
- **yours**: typed by you from the shelf;
- **estimate**: the reference price times the chain's price level. Levels marked as survey levels come from Consumers' Checkbook; the rest are rough guesses.

- **live (Kroger)**: for Kroger-family stores (Kroger, Mariano's, Ralphs, Fred Meyer and the rest), Stores > Real prices reads today's price at that exact store from Kroger's public Products API, sale price included. The Cartwise price server holds the Kroger codes and reads each store at most once a day (`web/README.md`), so nobody needs codes of their own. Until the server has codes, a shopper can paste codes from their own free Kroger developer app, kept on the phone. Items with no usable match keep their estimate, and the card names them. Each item has backup search words, and produce sold each in one place and by the pound in another is compared by its usual weight (`src/lib/kroger.ts`).
- **shared**: prices other Cartwise shoppers scanned or typed, once at least two agree, at that exact store or the same chain nearby (`src/lib/shared.ts`, turned off under You > Share prices).

The planner trusts prices in this order: yours, Kroger's for that store, shared at that store, checked, shared at the chain nearby, the reference basket, then an estimate. An estimate has to be 10% cheaper than a real price to win, so the plan leans on prices you can count on, and totals that rest mostly on estimates say "about".

### Your stores

Star the stores you usually shop at on Stores. The plan starts from them and adds another store only when it saves at least $5 a week (plus your time, in the balanced setting), and Home says what the extra stop saves. With no stars, Cartwise guesses your stores from your receipts, typed prices and logged trips.

### Nationwide

- A ZIP or city is turned into a map point with OpenStreetMap Nominatim, and supermarkets around it come from OpenStreetMap Overpass (about 4 miles, widening to 9 and then 19 miles if fewer than 4 are found, so rural towns work). Walmart, Target and Meijer stores tagged as department stores are included. A 5-digit ZIP is looked up as a postal code. "Use my location" reads the phone's location once (expo-location) and names the place with Nominatim's reverse lookup. Both are free for light use only; a launch needs a paid places provider.
- 59 chains are recognised (`src/data/chains.ts`): national ones (Walmart, Target, ALDI, Costco, Whole Foods, Trader Joe's, Lidl, Sam's Club), the Kroger banners, the Albertsons banners, and big regional chains (H-E-B, Publix, Wegmans, Hy-Vee, Meijer, Food Lion, Giant, ShopRite, WinCo and more). Unknown stores get average prices.
- The Coupons page works on every Kroger-family banner (18 banners: Kroger, Mariano's, Ralphs, Fred Meyer, King Soopers, Fry's, Smith's, Dillons, QFC, Pick 'n Save, Baker's and more) and every Albertsons-family banner (12 banners: Jewel-Osco, Safeway, Albertsons, Vons, Acme, Shaw's, Tom Thumb, Randalls, Carrs, Haggen and more), because each family shares one coupon page design.

### Good price check

- Every shelf price you type is kept on the phone (last 12 per item). The usual price is the middle of the reference price, any live regular prices, and the prices you typed, per unit, so pack sizes compare fairly.
- 10% or more below the usual is a good price; 10% or more above is high.

### Your own items

Cartwise plans meals with a fixed set of groceries it can price. Anything else goes under "Your own items" on the List: type a name, add a price if you know it, and switch on "Every week" for things you always buy. Cartwise guesses the aisle from the name (you can change it), shows them in shopping mode at every store, counts priced ones in the total and on Home, and keeps every-week items when a new week starts. They don't get store prices, since there's no price feed for them.

### Savings report

Home shows what Cartwise saved this week, this month and since you started, counted from three things it can show: sale prices (regular minus sale, per pack), food already at home that the meals use (what it would cost to buy again), and splitting the trip across stores (against the same list at the single cheapest store). Being under or over budget is shown separately. Where store prices are estimates, so are the savings. A week is added to the running total when you tap Start next week.

### Scan a receipt

**Scan receipt** on Home's "What you've spent" card (or at the bottom of the List) reads a Jewel-Osco or Trader Joe's receipt, or most others:

1. Take a photo of the receipt.
2. In Photos, press and hold on the words, tap **Select All**, then **Copy**. (This is the iPhone's free Live Text; nothing is sent anywhere.)
3. Paste it into the box and tap **Read receipt**.
4. Check the matches: tap **Change** to pick a different item or skip a line, and fix any price from a different pack size.
5. Save. The prices become yours for that store (the planner uses them), they go in the Price book, and the total is logged to your budget.

The reading handles store savings lines, "2 @ 1.25" quantities and "lb @ /lb" weights. It hasn't been tried on a real receipt photo yet.

## Aisle order per store

In shopping mode, **Aisle order at (store) > Change** lets you move aisles up or down to match how you walk that store. It's saved for that store only, and the List and the texted list follow it too. **Back to the usual order** undoes it.

## Price book

Under **You > Prices > Price book**: every shelf price you typed on the List or in shopping mode, item by item. Each item shows the last price and store, the low and high, and which store is usually cheapest once two stores have prices. Tap an item to see each price, or remove one you typed by mistake. Prices stay on the phone.

## Back up and restore

Everything Cartwise knows lives only on the phone. Under You > Back up and restore, "Save a backup" sends it all as text (save it to Notes or email it to yourself); pasting it back restores it after a reinstall or on a new phone.

### Budget tracker

- You type each trip's total. Receipt photos aren't read: that needs a text-reading service or a native build, which this test app doesn't have.
- A month's budget is the weekly budget x 52 / 12.

### Weekly reminder

- A local notification the phone schedules itself (expo-notifications, weekly trigger). No server, no push account. Works in Expo Go on iPhone.
- Tapping it opens Home on the "Time to plan this week" card. If notifications are off, the same card still shows in the app once the reminder time has passed.
- "Use my location" and the reminder need `expo-location` and `expo-notifications`, listed in package.json. If the folder was copied without running `npm install`, the app still runs: it hides "Use my location" and the reminder works in the app only.

### Coupons: what it does and doesn't do

- It opens the store's own coupon page. You sign in on that page; Cartwise never sees, fills or saves your password.
- It shows the site you're on, and warns you if a page isn't the store's own site.
- It shows your list items for that store on top, so you know which coupons to look for. You tap Clip yourself; Cartwise doesn't tap anything on the store's page.
- Automatic clipping was tried and dropped: Jewel-Osco ignores taps that don't come from a finger, and getting around that would break the store's rules.

## Waitlist page

`web/site/index.html` is a simple Cartwise landing page with a join-the-waitlist email box. It's set up for Netlify, which hosts it and keeps the sign-ups for free. The same free Netlify project runs the small price server for shared prices and Kroger prices (`web/netlify/`). See `web/README.md` for both.

## For developers

```
npm install
npm test            # planner and splits, staples and weeks, meals from sales, nationwide store parsing, chain matching, coupon pages, Kroger prices on a fake API, the price server with an in-memory store
npm run typecheck
npx expo start      # dev server for Expo Go
npx expo export --platform ios   # check the iPhone bundle builds
```

- Expo SDK 58, React Native 0.88, TypeScript. No router, no native modules beyond what Expo Go bundles (`react-native-webview`, `react-native-svg`, `@react-native-async-storage/async-storage`, `react-native-safe-area-context`), so it runs in Expo Go without a custom build.
- `src/lib/planner.ts` is the planning engine as pure functions (meals, packs, store combinations, drive order). It can move to a server unchanged.
- `src/lib/location.ts` is store search; `src/lib/clip.ts` lists each chain family's coupon page; `src/screens/` are the screens.
- Web preview: `npx expo start --web` (the Coupons page needs a phone).

Store list data © OpenStreetMap contributors (ODbL).
