# Skill Issue

It's not bad luck. It's a skill issue.

Search any chess.com or Lichess player and get:

- **Blunder flashcards.** Stockfish checks their games right in the browser and finds the moves that threw the game. Each blunder becomes a card: the position before it, and you find the move that should have been played. Cards you miss come back sooner (spaced repetition, like Quizlet's Learn mode).
- **Blunder patterns.** Each card is tagged by kind (hung piece, allowed fork, missed tactic, missed or allowed mate, positional) and by phase (opening, middlegame, endgame), so you can see which mistake keeps coming back and drill just those.
- **Missed wins.** Cards for the times the opponent blundered and the player didn't punish it.
- **Opening lessons.** Every opening they play, as White and as Black, with their record in each line. Each line has a lesson: step through it move by move, then practice playing your side from memory. It also shows how the line went in their own games and what came next.
- **Openings that cost you.** Openings and lines ranked by points scored against what the ratings predicted (Elo expected score), with the worst three called out as "fix these first".
- **Daily session.** A short session that mixes due cards with the costliest opening lines, with a day streak.

Searching and drilling need no account: the chess runs in the browser and progress is saved on
that device. Signing in (Neon Auth) saves progress to the account too, so it follows you to
other devices, and adds a profile and a saved theme.

Built on the shell template ([aKoolKev/sveltekit-starter](https://github.com/aKoolKev/sveltekit-starter)):
SvelteKit, Skeleton, Neon Postgres and Neon Auth, hosted on Netlify, which builds each push to `main`.
`CLAUDE.md` has the rules, `docs/FEATURES.md` the map of every feature.

## How it works

- **Games** come from [chess.com's public API](https://www.chess.com/news/view/published-data-api) or [Lichess's games export](https://lichess.org/api#tag/Games) (both free, no key): the last 6 months, up to 400 games, saved in IndexedDB so they're only downloaded once. A Lichess player's URL is `/u/name@lichess`.
- **Openings** are named with [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (public domain), matched by position so transpositions count. `npm run openings` rebuilds `src/lib/data/openings.json`.
- **Blunders**: [Stockfish 19](https://github.com/nmrugg/stockfish.js) (lite, single-threaded WebAssembly) evaluates every position in a Web Worker, up to 3 at once. A move that drops the player's winning chances by 15 points or more, using Lichess's formula, and wasn't the engine's choice becomes a card.
- **Board**: [chessground](https://github.com/lichess-org/chessground), with [chess.js](https://github.com/jhlywa/chess.js) for the rules.

## Getting started

Requires Node 20+, and the `gh`, `neon` and Netlify CLIs signed in.

```sh
npm install     # also copies Stockfish into static/engine/
npm run setup   # Neon project with Neon Auth, .env, tables, Netlify env variables, deploy secrets
npm run dev
```

`npm run setup` is safe to run again: each step skips what's already done.

### If something goes wrong

| What you see                                                 | What to do                                                                                                                                                               |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DATABASE_URL is not set` on every page                      | `.env` is missing or empty: run `npm run setup`                                                                                                                          |
| 500 after signing up, `Failed query: insert into "profiles"` | Run `npm run db:migrate`, then reload. The account already exists                                                                                                        |
| 500 after signing up, but `db:migrate` changes nothing       | Another app's `NEON_AUTH_*` or `DATABASE_URL` is set in your shell and beats `.env`: `unset` them or open a new terminal, restart `npm run dev`, clear localhost cookies |
| Safari sends you back to `/login` on localhost, Chrome works | Expected: Neon Auth's cookie is HTTPS-only and Safari won't keep it on `http://localhost`. Use Chrome locally                                                            |
| The Deploy action fails with an auth error                   | `gh secret list` should show `NETLIFY_AUTH_TOKEN` and `NETLIFY_SITE_ID`; run `npm run setup` again                                                                       |
| Sign-in works locally but not on the live site               | Add the site to Neon Auth's trusted domains: `neon neon-auth domain add https://<site>.netlify.app`                                                                      |

## Build the app

- **Pages** go in `src/routes/`. The chess pages (`/u/...`, `/library`) render in the browser only
  (`export const ssr = false` in their `+layout.ts`). Sign-in-only paths go in `PROTECTED` in
  `src/hooks.server.js`.
- **Tables** go in `src/lib/server/db/schema.js`: `npm run db:generate`, review the SQL in
  `drizzle/`, then `npm run db:migrate`.
- **Nav tabs** are in `src/lib/nav.ts`.
- **A feature built before?** Read its card in `docs/RECIPES.md` first.
- Keep `docs/FEATURES.md` and the Welcome page in step with what the app does (`CLAUDE.md`).

## Scripts

| Command                   | What it does                                       |
| ------------------------- | -------------------------------------------------- |
| `npm run setup`           | Neon, Netlify and GitHub setup for a new app       |
| `npm run dev`             | Dev server with hot reload                         |
| `npm run check`           | Type-check Svelte + JS                             |
| `npm run lint` / `format` | Prettier, ESLint, theme and colour checks          |
| `npm test`                | Unit tests (Vitest)                                |
| `npm run db:generate`     | Write a migration after editing `schema.js`        |
| `npm run db:migrate`      | Apply pending migrations to the database in `.env` |
| `npm run db:studio`       | Browse the database                                |
| `npm run themes:custom`   | Rebuild the themes                                 |
| `npm run themes:contrast` | Rebuild `theme-contrast.css` after changing themes |
| `npm run openings`        | Rebuild `src/lib/data/openings.json`               |
| `npm run library:check`   | Check every library puzzle is legal and solvable   |

`DATABASE_URL` decides which database a migration changes. If `.env` points at production,
consider a Neon branch for local work (`neon.ts` makes new branches expire after 7 days).

## Deploying

- Netlify builds and publishes every push to `main` (`netlify.toml`). The app's secrets live in
  Netlify's environment variables.
- Out of Netlify build minutes? Run the Deploy workflow by hand from GitHub's Actions tab
  (`.github/workflows/deploy.yml`): it builds there and uploads the result.
- Netlify also needs `NEON_API_KEY` and `NEON_PROJECT_ID` (see `.env.example`), or deleting an
  account fails: Neon Auth's own delete is switched off, so the server deletes through Neon's API.
- Run `npm run db:migrate` against production before merging a change that adds a table or
  column the app reads.
- On Netlify, never name a variable `AWS_*`: functions run on AWS Lambda, which reserves it.

## License

GPL-3.0-or-later, since Stockfish and chessground are GPL. Not affiliated with chess.com.
