# Coolify Frontend Deployment

## Application

- Type: Static site
- Base directory: `frontend`
- Build command: leave empty
- Output directory: leave empty / root
- Production domains: `https://operartis.io`, `https://www.operartis.io`
- Staging domain: `https://staging.operartis.io`

## DNS

Create DNS records pointing to the Hetzner CPX32 public IP:

- `A @`
- `A www`
- `A api`
- Optional: `A staging`

Use `AAAA` records only if IPv6 is configured on the server.

## Backend

Set the backend Coolify domain to:

- `https://api.operartis.io`

Set the backend environment variable if you want to override the default CORS list:

```text
ALLOWED_ORIGINS=https://operartis.io,https://www.operartis.io,https://staging.operartis.io
```

Recommended backend abuse-protection variables:

```text
MAX_REQUEST_BYTES=26214400
RATE_LIMIT_WINDOW_SECONDS=60
RATE_LIMIT_REQUESTS=600
HEAVY_RATE_LIMIT_REQUESTS=20
```

The backend defaults now allow only the three Operartis HTTPS origins. Add local origins to `ALLOWED_ORIGINS` only while actively testing from your Mac.

## Security Headers

For the frontend Coolify Static app, paste the full Nginx configuration for the matching environment:

- Staging frontend: `.coolify/nginx-staging.conf`
- Production frontend: `.coolify/nginx-production.conf`

The staging configuration includes `X-Robots-Tag: noindex, nofollow` and allows `https://api-staging.operartis.io` in the CSP. The production configuration does not include `noindex` and allows `https://api.operartis.io`.

These `.coolify/` helper files are intentionally listed in `.dockerignore` so they stay in Git for deployment operations but are not copied into the public static site when the build pack honors `.dockerignore`.

The current CSP is intentionally temporary/relaxed because the static frontend still uses inline scripts and runtime Babel. After the future React/Vite rebuild, remove `'unsafe-inline'` and `'unsafe-eval'`.

## Module apps built with Vite

The inventory module is a TypeScript + React app. Its source is in `inventory-app/` (shared frame code in `app-shared/`) and its built files are committed in `inventory/`, so the Static site still needs no build command.

After changing the source, run from `frontend/`:

```bash
pnpm install
pnpm test:inventory
pnpm build:inventory
```

and commit the updated `inventory/` folder together with the source.

- The built page is served at `/inventory/`, and the site menu and the dashboard link there (with the trailing slash, like `/vrp/`). The old single-file `inventory.html` is removed, so `/inventory` and `/inventory.html` now open the built page too: Nginx's `try_files` falls through to `inventory/index.html`, and the existing redirect sends `/inventory.html` to `/inventory`. No Nginx change is needed for this.
- The Nginx configurations in `.coolify/` deny requests to `node_modules`, `inventory-app`, `container-app`, `workforce-app`, `surgery-app`, `website-app`, `app-shared`, `package.json` and the pnpm files; paste the updated configuration into Coolify when deploying this change.
- Local development: `pnpm dev:inventory` (http://127.0.0.1:4176/inventory/, needs the backend on port 8000). `pnpm preview:inventory` serves the built files on port 4177.

## Root Page

`index.html` is the home page at `/`, `platform.html` the Platform page at `/platform`, `why-aps.html` the Why APS page at `/why-aps`, `about.html` the About page at `/about`, `contact.html` the Contact page at `/contact`, `blog.html` the blog at `/blog`, the seven `blog-*.html` its articles, `changelog.html` the changelog at `/changelog`, `api-docs.html` the public overview of the APIs at `/api-docs`, `privacy.html`, `imprint.html` and `terms.html` the legal pages, `accept-invite.html` and `reset-password.html` the pages behind the links in our emails, and `404.html` the page for addresses that do not exist. All of them are built from `website-app/` with TypeScript and Vite, without React. Do not edit them by hand. After changing the source, run:

```bash
pnpm install
pnpm test:website
pnpm build:website
```

and commit `index.html`, `platform.html`, `why-aps.html`, `about.html`, `contact.html`, `blog.html`, the `blog-*.html` files, `changelog.html`, `api-docs.html`, `privacy.html`, `imprint.html`, `terms.html`, `accept-invite.html`, `reset-password.html`, `404.html`, the drawings `assets/sign-in-*.svg` and the `website/` folder (its script and styles) together with the source. The Static site still needs no build command.

- A page's source is one HTML file in `website-app/`. The head, menu, closing section and footer that all pages share are in `website-app/partials/`, their texts in `src/site/text.ts`. Names, questions, pictures and articles of the modules are in `src/site/modules.ts`. The texts of the home page are in `src/home/text.ts`, those of the Platform page in `src/platform/text.ts`, those of the Why APS page in `src/why/text.ts`, those of the About page in `src/about/text.ts` (with the names of the cities on its map), those of the Contact page in `src/contact/text.ts`, those of the blog page in `src/blog/text.ts`.
- The articles share one layout (`partials/article.html`, `src/blog/article.ts`). Dates, headlines and first words are in `src/blog/articles.ts`, the text of each article in `src/blog/texts/` in all three languages, and the small problem it opens with in `src/blog/puzzles/`. The note at the top of `website-app/blog.html` says what a new article needs.
- The changelog and the API overview take their content from `changelog-data.js` and `operartis-api-catalog.js` in the frontend root, which the dashboard reads too. After a new release or API entry run `pnpm build:website`: the build writes the English list into the pages and renews the version behind both files, so browsers fetch the new one. In `dashboard.html` the version is still raised by hand. The page texts are in `src/changelog/text.ts` and `src/api/text.ts`. The run at the top of the API page is a recorded one (`src/api/run.ts` says how it was made); the full guides stay in the dashboard, so put no field names or sample files on the public page.
- The legal texts are in `src/legal/texts/`, in all three languages. A test keeps a fingerprint of each: whoever changes a text gives it a new date and the test its new fingerprint. The questions at the top of the privacy policy and the terms (`src/legal/questions.ts`) are answered with sentences quoted from the text; the build stops if a quotation is no longer in it. The three pages carry `noindex` until counsel has reviewed them.
- The contact form sends to the backend's `/contact`, which takes a name, an email address, a company and a message. What the visitor chooses (a demo, advice, routes …) stands in English at the top of the message (`src/contact/message.ts`). A link such as `/contact#build` or `/contact#demo-routes` opens the form with that choice made.
- English is written in the HTML, so the page is complete without a script. Vietnamese and German are in the text files; the build stops if a translation is missing.
- Signing in looks the same everywhere because the website, the dashboard and all tools share three files in the frontend root: `operartis-access-shell.css` (the look), `operartis-auth-ui.js` (the form) and `operartis-access-gate.js` (the screen in front of a tool). After changing one, raise its `?v=` in every page that loads it, in `website-app/partials/` and in `*-app/index.html`; a test finds the ones left behind. The stylesheet must not style anything outside the sign-in screens, because the tools load it too. The drawing of each tool comes from `website-app/src/account/drawings.ts`; the build writes it to `assets/sign-in-<name>.svg`. A new module needs a drawing there, its rule in the stylesheet and its name in the gate.
- `404.html` is shown under any address, so everything in it starts from `/` (`<base>`). `50x.html` is shown when our server fails, so it carries everything it needs in one file; it is not built, edit it directly.
- To add a page, create `website-app/<name>.html`, list it in `PAGES` in `website-app/pages.ts` and add its script and texts. The build writes the finished page to the frontend root.
- Local development: `pnpm dev:website` (http://127.0.0.1:4184) shows changes at once. The dashboard and the tools are not on that server.

- A new module gets an entry in `src/site/modules.ts` (it then appears on both pages) and a place on the Platform page's timeline in `src/platform/horizon.ts`; if it was on the roadmap, take it off the list in `platform.html`.

`terminal.html` is a lightweight redirect to `/` so old bookmarks to `/terminal.html` keep working without maintaining a second copy of the app.

Optional server redirect (preferred over the HTML stub if your reverse proxy supports it):

```nginx
location = /terminal.html {
    return 301 /;
}
```

## Cutover Checklist

- Confirm `https://api.operartis.io/` returns the backend health response.
- Confirm `https://operartis.io/` opens the Operartis terminal.
- Confirm `forecaster.html`, `mlforecaster.html`, and the inventory page (`/inventory/`) call `https://api.operartis.io`.
- Keep Vercel online for 7 days as rollback, then remove or disable it.
