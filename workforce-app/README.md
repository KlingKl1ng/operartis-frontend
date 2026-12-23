# Workforce Scheduling

The page at `/workforce/`: React, TypeScript and Vite. The built files go to `workforce/` and are committed, so the static site needs no build command. The look is shared with the other tools (`app-shared/look/`, see `DESIGN_SYSTEM.md` §1.3).

## Commands

Run from the root of the repository:

```bash
pnpm install
pnpm dev:workforce
pnpm test:workforce
pnpm typecheck:workforce
pnpm build:workforce
```

After changing the source, commit the updated `workforce/` folder together with it.

## Where things are

- `src/domain/`: the roster and its figures, one day hour by hour, the goals, the colours of the shifts. No React, all tested.
- `src/api/roster.ts` and `src/data/useRoster.ts`: the requests, and the state of one input with its check, its run, its roster and what is saved. `src/data/useDesk.ts` holds what is looked at: ward, role, search, person, day and list.
- `src/views/`: the start, the sentence with the run, the roster with the panel of one day, the day hour by hour, the lists under it (open places, fairness, rotation, rules) and the windows.
- `src/i18n/`: all texts in English, Vietnamese and German. `messages.ts` translates what the server says.
- `src/testing/example.ts`: the small hospital the tests use.

## Changing the roster by hand

The page never decides whether a shift is allowed. For the day that is opened it asks `/workforce/roster/cell`, which names every choice with the rules it would break; after a change `/workforce/roster/check` works out the whole roster again. A choice that breaks a rule can still be taken: the roster then says so until it is put right. An absence goes to `/workforce/repair`, which changes as few other days as it can.

Exports of a changed roster send it as the page has it; an unchanged one is exported by its run.

## The backend

The page imports an Excel workbook or a JSON file, checks the input after every change, starts a run and asks for its progress. Inputs are kept in versions, each with its rosters. Sign-in and the protection against forged requests are the shared ones of all tools. The development server passes `/auth` and `/api/workforce` on to `127.0.0.1:8000`.

A new rule, message or finding of the backend needs its text in all three languages; the tests compare with the backend when its repository lies beside this one.
