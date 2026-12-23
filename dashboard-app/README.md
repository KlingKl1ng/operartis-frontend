# Dashboard

The page at `/dashboard`: React, TypeScript and Vite. The built files go to `dashboard/` and are committed, so the static site needs no build command. The look is shared with the tools (`app-shared/look/`, see `DESIGN_SYSTEM.md` §1.3).

## Commands

Run from the root of the repository:

```bash
pnpm install
pnpm dev:dashboard
pnpm test:dashboard
pnpm typecheck:dashboard
pnpm build:dashboard
```

After changing the source, commit the updated `dashboard/` folder together with it.

## Where things are

- `src/domain/`: the address of each section, who may do what, runs and their figures, messages, times and time zones, tools, API keys. No React, all tested.
- `src/api/client.ts` and `src/data/useAccount.ts`: every request, and what is loaded when. Owners and admins get the parts of the organization too.
- `src/views/`: one file per section, those of the organization in `admin/`. `Table.tsx` is the list all of them use.
- `src/i18n/`: all texts in English, Vietnamese and German. `messages.ts` translates what the server says.
- `src/testing/example.ts`: the small organization the tests use.

## Addresses that must keep working

E-mails, messages, the tools and the API guides link to sections: `#overview`, `#modules`, `#notifications?filter=…&job=…`, `#reports`, `#security?tab=api-keys`, `#api?module=…&doc=…`, `#admin-overview`, `#admin-user?id=…` and the older `#activity`. `src/domain/route.ts` reads and writes them.

## The backend

The page only leaves out what the server would refuse; the server decides. All requests go to `/auth`, and two tools that can be switched off are asked for at `/workforce/health` and `/surgery/health`. The development server passes them on to `127.0.0.1:8000`.

Ending an account needs a backend that knows the status `ended` (migration 0019). Deploy that first.

The server says its messages in English and names the event; the page puts them into the language of the reader. A new event, kind of run, message or refusal of the backend needs its text in all three languages; the tests compare with the backend when its repository lies beside this one.

## Shared with the website

The list of APIs (`operartis-api-catalog.js`) and the changelog (`changelog-data.js`) lie in the root of the site. After changing one, run `pnpm build:website`, raise its `?v=` in `dashboard-app/index.html` and run `pnpm build:dashboard`. The guides themselves come from the backend after sign-in and are never files of the site.
