# Cartwise waitlist page

`index.html` is a one-page site with a "Join the waitlist" email box. It's plain HTML with no build step, separate from the app (the app never loads it).

## It isn't live yet

Two things are still needed, and both are free:

1. **Somewhere to host the page** so it has a web address.
2. **Somewhere to keep the emails** people type in.

Until a sign-up service is set, the form checks the email and says sign-ups aren't open yet. Nothing is sent anywhere.

## Free ways to do it

- **Netlify (one free account does both).** Netlify hosts the page and collects the form, because the form is already marked for Netlify. Sign-ups show in Netlify's dashboard and can be emailed to you. Set `FORM_ENDPOINT = '/'` in `index.html`.
- **GitHub Pages plus Formspree (two free pieces).** GitHub Pages hosts it from this public repo; you turn it on in the repo's Settings > Pages. A free Formspree account collects sign-ups and emails them to you. It allows about 50 a month on the free plan. Paste the Formspree form address into `FORM_ENDPOINT`.

Either way, a short privacy line ("we only use your email to tell you when Cartwise is ready") is already on the page. If emails are later sent in bulk, they need an unsubscribe link.
