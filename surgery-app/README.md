# Surgery Scheduling

The page at `/surgery/`: React, TypeScript and Vite. The built files go to `surgery/` and are committed, so the static site needs no build command. The look is shared with the other tools (`app-shared/look/`, see `DESIGN_SYSTEM.md` §1.3).

## Commands

Run from the root of the repository:

```bash
pnpm install
pnpm dev:surgery
pnpm test:surgery
pnpm typecheck:surgery
pnpm build:surgery
```

After changing the source, commit the updated `surgery/` folder together with it.

## Where things are

- `src/domain/`: the plan and its figures, the waiting list, the limits, the goals, the greys of the urgency classes. No React, all tested.
- `src/api/surgery.ts` and `src/data/usePlan.ts`: the requests, and the state of one input with its check, its run, its plan, the roster it follows and what is saved. `src/data/useDesk.ts` holds what is looked at: search, specialty, surgeon and list.
- `src/views/`: the start, the sentence with the run, the plan with the panel of one case, the lists under it (waiting list, changes, beds, surgeons, rules) and the windows.
- `src/i18n/`: all texts in English, Vietnamese and German. `messages.ts` translates what the server says.
- `src/testing/example.ts`: the small hospital the tests use.

## Changing the plan by hand

The page never decides whether a session is open for a case. While a case is moved it asks `/surgery/plan/options`, which names for every session the rules that close it and what the case would cost there; after each change `/surgery/plan/check` judges the whole plan again. Only open sessions can be chosen. Reported absences and closed rooms change the input; the plan may then break a rule and says so until it is planned again.

"Mark as given" (`/surgery/plan/publish`) turns the dates of the plan into the dates patients know. A later plan keeps them where it can, and always inside the frozen days and for locked cases.

## The Workforce roster

The surgeons' days and the number of theatre teams can come from a roster saved in Workforce Scheduling. The limits it replaces are kept in the input and come back when the roster is removed. In the other direction the page works out the theatre staff a plan needs and saves it as a new version of the Workforce input.

## The backend

The page imports an Excel workbook or a JSON file, checks the input after every change, starts a run and asks for its progress. Inputs are kept in versions, each with its latest plan. Sign-in and the protection against forged requests are the shared ones of all tools. The development server passes `/auth` and `/api/surgery` on to `127.0.0.1:8000`; saving the staff demand to Workforce Scheduling works on the built page only (`/api/workforce` is not passed on).

A new rule, message or finding of the backend needs its text in all three languages; the tests compare with the backend when its repository lies beside this one.
