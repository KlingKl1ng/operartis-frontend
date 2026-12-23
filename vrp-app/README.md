# Vehicle Routing

The page at `/vrp/`: React, TypeScript and Vite, with MapLibre for the map. The built files go to `vrp/` and are committed, so the static site needs no build command. The look is shared with the other tools (`app-shared/look/`, see `DESIGN_SYSTEM.md` §1.3).

## Commands

Run from the root of the repository:

```bash
pnpm install
pnpm dev:vrp
pnpm test:vrp
pnpm typecheck:vrp
pnpm build:vrp
```

After changing the source, commit the updated `vrp/` folder together with it.

## Where things are

- `src/domain/`: the scenario, changes to its tables, the plan as the page shows it, the colours of the routes. No React, all tested.
- `src/api/routing.ts` and `src/data/useRouting.ts`: the requests, and the state of one scenario with its check and its run.
- `src/views/`: the start, the sentence with the run, the desk (map, list and day), the tables, the window for data and saved scenarios.
- `src/map/`: the map itself. It is loaded only when a scenario is open.
- `src/i18n/`: all texts in English, Vietnamese and German. `messages.ts` translates what the server says.

## The map

- Light: OpenStreetMap tiles. On a local host they come straight from OpenStreetMap, which is for development only. Elsewhere the page asks its own server at `/map-tiles/{z}/{x}/{y}.png`, or the address in `VITE_VRP_TILE_URL` during the build.
- Dark: the vector map of OpenFreeMap, or the style in `VITE_VRP_DARK_STYLE_URL`.

## The backend

The page imports an Excel workbook or a JSON scenario, has it checked, starts a run, asks for its progress, shows the result and offers it as Excel, JSON or GeoJSON. Sign-in and the protection against forged requests are the shared ones of all tools. The development server passes `/auth` and `/api/vrp` on to `127.0.0.1:8000`.

The public road service answers for at most 100 places at once, depots and customers together. With more, the page says so; the solver itself takes up to 250 customers with a road service of our own.
