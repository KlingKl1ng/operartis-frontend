# Container Optimization

The page at `/container/`: React, TypeScript and Vite, with three.js for the 3D picture. The built files go to `container/` and are committed, so the static site needs no build command. The look is shared with the other tools (`app-shared/look/`, see `DESIGN_SYSTEM.md` §1.3).

## Commands

Run from the root of the repository:

```bash
pnpm install
pnpm dev:container
pnpm test:container
pnpm typecheck:container
pnpm build:container
```

After changing the source, commit the updated `container/` folder together with it.

## Where things are

- `src/domain/`: the goods, the load with its steps and bays, where the weight lies, moving boxes, the colours. No React, all tested.
- `src/api/loading.ts` and `src/data/useLoading.ts`: the requests, and the state of one plan with its run and its load. `src/data/useMoving.ts` holds the boxes while they are moved by hand.
- `src/views/`: the start, the sentence with the run, the desk (all loads, the open one, its figures), the goods, the tables and the windows.
- `src/scene/`: the 3D picture. It is loaded only when a load is shown in 3D, from the side or from the top.
- `src/i18n/`: all texts in English, Vietnamese and German. `messages.ts` translates what the server says.

## Moving boxes by hand

The page only works out where a box comes to rest. Whether the load keeps every rule is for the server to say: after each move the page asks `/container/layout/check`, and `/container/layout` turns the moved boxes into a new load plan. Changes that break a rule cannot be kept. Where the weight lies is shown, but it does not stop a change.

## The backend

The page imports an Excel workbook, starts a run, asks for its progress, shows the load and exports it as an Excel load plan in the language of the page. Plans are kept in versions, each with its load. Sign-in and the protection against forged requests are the shared ones of all tools. The development server passes `/auth` and `/api/container` on to `127.0.0.1:8000`.

A new item, rule or message of the backend needs its text in all three languages; the tests compare with the backend when its repository lies beside this one.
