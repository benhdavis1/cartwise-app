# Cartwise waitlist page and price server

`site/index.html` is a one-page site with a "Join the waitlist" email box. It's plain HTML with no build step, separate from the app (the app never loads it).

## Going live on Netlify

The page is set up for Netlify, which hosts it free and keeps the sign-ups (Netlify Forms). `netlify.toml` at the top of the repo tells Netlify to publish `site/`, with nothing to build, to run the functions in `netlify/functions/`, and to skip deploys when only the app changed.

One-time steps in Netlify (signed in):

1. **Add new project > Import an existing project > GitHub**, pick **cartwise-app**, and press **Deploy**. The settings fill themselves in from `netlify.toml`. If cartwise-app isn't listed, use the link there to let Netlify see that repo on GitHub.
2. In the new project, open **Forms** and turn on **form detection**.
3. Open **Deploys** and run **Trigger deploy** once, so Netlify finds the waitlist form.

Optional: rename the project to get an address like cartwise.netlify.app, and under **Notifications** add an email alert for each new sign-up.

Sign-ups then show under **Forms > waitlist**. Before then, the form says it didn't go through.

A short privacy line is on the page. If emails are later sent in bulk, they need an unsubscribe link.

## Link previews

`site/index.html` has Open Graph and Twitter tags, and `site/share.png` (1200 x 630) is the picture that shows when the link is texted or posted. They point at https://getcartwise.netlify.app/. If the site moves to its own domain, change the four addresses that start with that.

## Price server

Three small Netlify Functions, on the same free Netlify project as the page:

- `POST /api/report`: a phone sends prices it saw at one store (from a scanned receipt or a typed shelf price), as a price per unit of each item.
- `POST /api/prices`: a phone asks for the shared prices at its stores.
- `POST /api/kroger`: a phone asks for today's Kroger prices at a Kroger-family store (Kroger, Mariano's, Ralphs and the rest). The Kroger codes live only on the server.

Prices are kept in Netlify Blobs (built in, free, no setup). The logic is in `netlify/lib/core.ts`, tested in `tests/server.test.ts` with an in-memory store.

Keeping it honest, simply:
- A price is shared only when at least 2 different phones report it, within 40% of the middle price. Others are left out.
- Prices far from normal for the item (under a fifth or over six times the reference price) are dropped on arrival.
- Each phone keeps one report per item per store; reports older than 90 days stop counting.
- Daily caps: 300 prices per phone, 600 per connection, 30 fresh Kroger stores per connection and 150 in all (Kroger's free tier allows 10,000 searches a day; each store takes about 45 to 60).
- Phones are known only by a random ID made on the phone, stored hashed. Nothing else about the shopper is sent.

Shared prices also count for the same chain nearby (an area about 35 by 25 miles), since one chain usually prices alike across a metro area. The planner trusts a store's own shared price over a checked one, and a nearby one after it.

### Kroger codes (one-time, in Netlify)

In the Netlify project, **Project configuration > Environment variables > Add a variable**, twice:

- `KROGER_CLIENT_ID`: the client ID of the Kroger developer app
- `KROGER_CLIENT_SECRET`: its client secret

Then **Deploys > Trigger deploy > Deploy project**, so the functions pick them up. Until then the app says Kroger prices aren't turned on yet and lets a shopper paste their own codes instead.

### Free plan

Netlify's free plan has 300 credits a month and never charges. Each production deploy uses 15, so pushes only deploy when `web/` or the app files the server shares change (see `ignore` in `netlify.toml`). Function calls and page views use very little. If the credits run out, the page and server pause until the next month.
