# App rules

This app started from the shell template (aKoolKev/sveltekit-starter). The stack and the look are
already decided: build the app's own features, don't re-decide these.

## The stack

- SvelteKit (Svelte 5 runes), JavaScript with JSDoc on the server, TypeScript in `$lib` helpers.
- Neon Postgres through Drizzle (`src/lib/server/db/schema.js`), Neon Auth for accounts.
- Tailwind 4 + Skeleton (`@skeletonlabs/skeleton-svelte`) for every component; Lucide icons.
- Hosted on Netlify, which builds each push to `main` (`netlify.toml`); docs-only pushes and pull
  requests are skipped to save build minutes. `deploy.yml` is a spare, started by hand.
  PRs run `ci.yml`: lint, check, test, library check, build.

## The chess side

- The chess pages (`/u/[username]/...`, `/library`) run in the browser only (`ssr = false` in their
  `+layout.ts`): chess.com's and Lichess's public APIs (`$lib/chesscom.ts`, `$lib/lichess.ts`;
  a player key is `name` or `name@lichess`, `$lib/source.ts`), Stockfish in a Web Worker
  (`$lib/engine.ts`, copied to `static/engine/` on install) and the board (chessground).
- Their progress (engine results, flashcards, streak) is saved in IndexedDB through
  `$lib/storage.ts`, and for signed-in users also to `player_data` (`$lib/sync.ts`, merged on load
  by `$lib/merge.ts`). Save through `player.persist`, not `save`, so both copies stay in step. A new
  kind of saved data needs a merge rule and an entry in `KINDS` (`/api/players/[player]`).
- New external hosts go in the CSP in `vite.config.ts` (chess.com's API and avatars are there).
- Library puzzles are checked by `npm run library:check`; run it after editing
  `src/lib/data/library.ts`.

## Before building a feature

1. Check `docs/RECIPES.md`. If the feature (or part of it) was built before, read that card and
   only the files it lists, then adapt them. Don't search old repos wholesale.
2. New tables go in `schema.js`, keyed off the user (`authUser.id`, `on delete cascade`).
   `npm run db:generate`, review the SQL, then the user runs `npm run db:migrate`.
3. Pages that need a signed-in user get added to `PROTECTED` in `hooks.server.js`. Always filter queries by `locals.user.id` on the server.

## Keep docs/FEATURES.md up to date

Any change that adds, removes or changes a feature updates `docs/FEATURES.md` in the same PR: the
flowchart and a short section. Concise bullets, plain words first, then the file or function.
Small Mermaid diagrams only when a flow is easier to see than read. Pure refactors need no change.

## Keep the signed-out home page current

`src/lib/components/Home/Welcome.svelte` is what visitors see before signing up. When a feature is
added, changed or removed, update what it highlights in the same PR. Pitch the best features;
previews show real features built from real components.

## Inputs get a clear button

Every text input and textarea gets a ✕ to clear it: use `ClearableInput` / `ClearableTextarea`
(`src/lib/components/`), not a bare `<input>`.

## UI: Skeleton, theme colours, Refactoring UI

- Use Skeleton's components (Dialog, Switch, Tabs, SegmentedControl, Menu, Popover...) before
  hand-rolling one; copy the usage style from an existing component.
- Colours come from the theme utilities (`text-accent`, `preset-accent`, `text-muted`,
  `btn-primary`...), never raw Tailwind colours like `red-600`
  (`scripts/check-theme-colors.js` enforces this).
- Any UI change loads the `refactoring-ui` skill (`.claude/skills/refactoring-ui/`) and runs its
  Design Audit Checklist on the changed screens before the PR. Where it clashes with this repo,
  the repo wins.

## Pull requests

- Work on a branch, run `npm run lint`, `npm run check`, `npm test` and `npm run library:check`,
  then open a concise PR.
- When a feature here would help every app, port it back to the shell template, or add or update
  its recipe card there.
