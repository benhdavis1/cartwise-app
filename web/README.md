# Cartwise waitlist page

`index.html` is a one-page site with a "Join the waitlist" email box. It's plain HTML with no build step, separate from the app (the app never loads it).

## Going live on Netlify

The page is set up for Netlify, which hosts it free and keeps the sign-ups (Netlify Forms). `netlify.toml` at the top of the repo tells Netlify to publish only this folder, with nothing to build, and to skip deploys when only the app changed.

One-time steps in Netlify (signed in):

1. **Add new project > Import an existing project > GitHub**, pick **cartwise-app**, and press **Deploy**. The settings fill themselves in from `netlify.toml`. If cartwise-app isn't listed, use the link there to let Netlify see that repo on GitHub.
2. In the new project, open **Forms** and turn on **form detection**.
3. Open **Deploys** and run **Trigger deploy** once, so Netlify finds the waitlist form.

Optional: rename the project to get an address like cartwise.netlify.app, and under **Notifications** add an email alert for each new sign-up.

Sign-ups then show under **Forms > waitlist**. Before then, the form says it didn't go through.

A short privacy line is on the page. If emails are later sent in bulk, they need an unsubscribe link.

## Link previews

`index.html` has Open Graph and Twitter tags, and `share.png` (1200 x 630) is the picture that shows when the link is texted or posted. They point at https://getcartwise.netlify.app/. If the site moves to its own domain, change the four addresses that start with that.
