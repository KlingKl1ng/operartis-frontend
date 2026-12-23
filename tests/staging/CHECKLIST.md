# Staging test of the new design

Staging is `https://staging.operartis.io`. It has its own database and its own accounts, so nothing here touches production.
This folder is kept out of the website by `.dockerignore`.

## 1. Putting it on staging

1. In Coolify, staging frontend, field for the Nginx configuration: paste `.coolify/nginx-staging.conf`, save. The new
   lines only refuse four more source folders, so the order with step 2 does not matter. It takes effect with the next deployment.
2. Push the commit to `database-auth`. Coolify deploys it.
3. Run `node tests/staging/check-site.mjs https://staging.operartis.io`. It compares every public file with this folder,
   follows every link, and looks at redirects, blocked files, security headers, map tiles and the backend. It only reads.

The backend stays as it is: everything the new pages need has been on both servers since 2026-12-23.

## 2. By hand: what a program cannot judge

Tick what works. For anything else, a photo or screenshot and the address are enough.

### Safari on the Mac

- [ ] Home page: the search in the picture runs, "Routes", "Roster", "Loading", "Theatres" and "Stock" change it.
- [ ] Platform, Why APS and Changelog: the slider in the drawing at the top moves smoothly. About us: the map reacts to the pointer.
- [ ] Sign in, open the dashboard, change language and theme, reload: both stay.
- [ ] Vehicle Routing, "Look at an example": the map shows streets, light and dark. Optimize the routes.
- [ ] Container Optimization, example: optimize, turn the load in 3D, switch to "Side", "Top" and "2D plan".
- [ ] Each of the other five tools: open the example or sample data, run it once, download the Excel file and open it.
- [ ] Upload one of your own files in ML Forecaster and in Inventory Optimizer.
- [ ] Advanced ML Forecaster still opens (it keeps the old look for now).

### On the phone (iPhone with Safari, and an Android phone with Chrome if there is one)

- [ ] Home page, Platform and one article: nothing sticks out at the side, the text is easy to read.
- [ ] Menu opens and closes, all entries lead somewhere, the language can be changed.
- [ ] Sign in with the password manager of the phone. The keyboard does not cover the button.
- [ ] Dashboard: open the menu, one tool, one earlier run.
- [ ] Vehicle Routing: two fingers move and zoom the map, one finger scrolls the page past it.
- [ ] Container Optimization: a finger moving sideways turns the 3D view, two fingers zoom, up and down scrolls the page.
- [ ] Workforce and Surgery Scheduling: scroll the roster and the theatre plan sideways, tap one entry.
- [ ] Turn the phone sideways and back on one of these pages.

### Emails

Use an address of yours that has no account on staging yet.

- [ ] Contact: open "Book a demo", choose something, write "Test", send. The page thanks you by name, and the message
      arrives at the contact address with your choices at the top. "Reply" goes to the address you typed.
- [ ] Invitation: dashboard, Invitations, invite the second address. The email arrives, its link opens "Welcome to Operartis"
      on staging (not on operartis.io), and choosing a password signs you in. The link is good for 7 days.
- [ ] Open the same link again: the page says that it can no longer be used, and leads to signing in.
- [ ] New password: sign out, "Sign in", "Forgot password?", second address. The email arrives, its link opens "Choose a new password"
      on staging. The old password no longer works, the new one does. The link is good for 30 minutes and for one use.
- [ ] End the test account: dashboard, Users, status "Ended". The list then shows from which day its data is deleted.

### Reading

- [ ] Vietnamese: home page, Platform, Why APS, one article, one tool.
- [ ] German: the same pages.
- [ ] Privacy policy, terms and imprint: only a look here. They still need the lawyer's review before production.

## 3. If something is badly wrong

The version before can be back in a few minutes, in one of two ways:

- In Coolify, staging frontend, "Rollback": choose the image before this one, if it is still listed. Good for a short stop.
- `git revert -m 2 <merge commit>` on `database-auth` and push. This brings back exactly the files of `4d9053b`. Before the
  new design goes up again, revert that revert.

While staging has the new design and production does not, an urgent fix for the live site starts from `main`, not from
`database-auth`; otherwise it would take the new design along.

## 4. Before production

- [ ] Everything above is ticked, or decided.
- [ ] The lawyer has reviewed privacy policy, terms and imprint. After that, `noindex` comes off those three pages
      (`website-app/privacy.html`, `terms.html`, `imprint.html`, then `pnpm build:website`).
- [ ] `.coolify/nginx-production.conf` is pasted into the production frontend in Coolify.
- [ ] Push to `main`, then `node tests/staging/check-site.mjs https://operartis.io`.
