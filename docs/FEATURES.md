# Features and how they work

A map of everything the app does, then a short section on each feature. The shell's own features
come first; add the app's below them. Mermaid charts render on GitHub (on a phone, open this file
in the browser if the app shows code).

## Feature map

```mermaid
flowchart TD
    V([Visitor]) --> HOME{Signed in?}
    HOME -- No --> WEL[Welcome page]
    WEL --> LOGIN[Sign up / Sign in]
    WEL --> LEGAL[Terms + Privacy]
    LOGIN --> RESET[Forgot password: emailed code]
    RESET --> LINKED
    LOGIN --> LINKED{Chess account linked? optional at sign-up}
    HOME -- Yes --> LINKED
    LINKED -- No --> LINK[Home: link chess.com or Lichess]
    LINK --> PLAYER
    LINKED -- Yes --> PLAYER[Your games /u/name]
    PLAYER --> CARDS[Blunder flashcards + patterns]
    CARDS --> BOSS[Weakness bosses]
    CARDS --> REMATCH[Rematch Past You]
    PLAYER --> OPEN[Opening lessons]
    PLAYER --> TODAY[Daily session + streak]
    V --> LIB[Library: concepts, puzzles, quiz]
    V --> TOOLS[Tools: notebook, board vision, board and notation, chess clock, threat spotter, calculation drill, endgame trainer, opening drill]
    PLAYER --> PROF[Profile: account, board style, preferences, accessibility]
    PROF --> P0[Change chess account]
    PROF --> P1[Name + username]
    PROF --> P2[Delete account]
    V --> THEME[Themes + light/dark]
```

## Sign in and accounts

- Email and password through Neon Auth. Sign-up asks for a name and a username.
- Password fields have an eye button that shows what was typed (`ClearableInput`).
- Reset password: Forgot password? on the sign-in page, or Reset password on Profile. Neon Auth
  emails a code; the code and a new password sign you in (`/reset-password`,
  `$lib/server/passwordReset.js`). It never says whether an email has an account.
- `hooks.server.js` reads the session on every request, sends signed-out visitors away from
  `PROTECTED` paths, and makes the `profiles` row on the first visit (`ensureProfile`).
- After signing in, people go back to where they were headed (`$lib/server/destination.js`, which
  only allows paths on this site).

## Home, Welcome and linking your chess account

- The app is about your own games: you sign up, link your chess.com or Lichess account, and
  review your blunders. There's no searching other players.
- Signed out: `Welcome.svelte` pitches the app, with one Get started button (sign-up) as its call to action. Keep it in
  step with the features. The library stays open to everyone.
- Sign-up has an optional chess account field (`ChessAccountField.svelte`): checked on that
  site in the browser first (`$lib/chessAccount.ts`), then saved with the new account.
- Signed in: home goes to your Today page; until an account is linked, home shows the link form
  (`LinkForm.svelte`) instead (`src/routes/+page.server.js`). There's no separate link page or tab.
- Linking: pick chess.com or Lichess, type the username; it's checked on that site, then saved on
  the profile (`profiles.chess_username`, `/api/me`). No ownership check: the games are public.
  Profile's Chess account card opens the same form to change it.
- `/u/...` needs sign-in (`PROTECTED`) and only shows your linked account: any other name
  redirects to yours, keeping the rest of the path (`src/routes/u/[username]/+layout.server.js`).
- The nav's first tab is My games (Home until an account is linked), then Library and Profile.

## Profile

- Change name (stored by Neon Auth) and username (unique, in `profiles`). Each is a compact row,
  the value and a pencil, that opens its form in place (`EditableField.svelte`, from doneable).
  `/profile#username` opens the username's form.
- Sections are listed beside the page on wide screens, lighting the one in view, and as a row of links
  on phones (`SectionNav.svelte`, `$lib/sectionSpy.ts`, from doneable). A new section needs an `id`
  and a line in `sections`.
- Delete account: password plus typing DELETE. Neon Auth's own delete-user is switched off for
  managed auth (it answered "User not found"), so the server checks the password by signing in
  with it, then deletes the user through Neon's API (`$lib/server/neonAdmin.js`, needs
  `NEON_API_KEY` and `NEON_PROJECT_ID`). The database deletes everything tied to the user
  (`on delete cascade`) and the session cookies are cleared.

## Themes and layout

- Light, dark or system, picked in the header (`ThemePicker`), drawn before the page paints
  (`app.html`), so nothing flashes.
- Each theme has its own personality on top (`extras.css`): its own fonts, corners, page
  background, card edges and board. With the default board (Wood), the board takes the theme's
  squares (`--tb-light` / `--tb-dark`).
- Search and link previews (`$lib/seo.ts`): every page's HTML gets a description, a canonical
  link and Open Graph / Twitter tags from the server (`metaTags`, put in place of `%seo%` in
  `app.html` by `hooks.server.js`), even pages drawn only in the browser; previews show
  `static/og-image.png`. Topics use their summary, tools their Tools-page text (`$lib/tools.ts`,
  shared with the Tools page). Signed-in and unknown pages get `noindex`. `/sitemap.xml` lists
  the public pages; `robots.txt` points to it and keeps `/u/`, `/profile` and `/api/` out.
  `/tools`, `/library` and `/library/[id]` are server-rendered (`ssr = true` in their
  `+page.ts`) so their text is in the HTML; the drills stay browser-only.
- Google Search Console verifies the site through `static/google14e35c4c32e41379.html`. Keep it
  (Google re-checks it) and leave its one line exactly as it is.
- Admin dashboard (`/admin`, `$lib/server/admin.js`): for accounts with `profiles.is_admin`
  (switched on by hand in the database, so no email lives in the code); anyone else gets a 404,
  and Profile shows the link only to admins. People: accounts, new (day/week/30 days), active
  (progress synced), chess.com vs Lichess, and a sign-ups-per-day chart. Traffic: views and
  visits today and per day (chart), top pages this week. The stack: the deployed commit
  (`__BUILD_SHA__`, vite.config.ts), Neon (round trip, size, rows per table, the period's
  compute and transfer from Neon's API), chess.com and Lichess health (`$lib/server/status.js`,
  shared with `/api/status`) and the latest GitHub Actions runs (public API, cached 5 minutes).
  Each source fails on its own with its error.
- Test accounts: browser tests sign up with `@example.com` addresses. /admin never counts them,
  and `netlify/functions/clean-test-accounts.mjs` (a Netlify scheduled function, daily) deletes
  any older than a day, which cascades to their sessions, profile and progress. Use only
  `@example.com` for test sign-ups so they're cleaned up.
- Page view counts (`traffic` table, `$lib/server/traffic.js`, `/api/track`): after each
  navigation the browser sends the route id ("/library/[id]", never the real path) and whether
  it started a visit (first page in the tab). Counted per route per UTC day, with no cookie, IP
  or user id; only real routes count; not in dev, on /admin, or with Do Not Track / GPC.
- Outage banner (`OutageBanner.svelte`, `$lib/outages.svelte.ts`, `$lib/services.ts`): when
  chess.com, Lichess or Lichess's master-games explorer is down or slow, a notice under the
  header names it, says what won't load, and that it's on their side. Two sources: on start-up
  `/api/status` asks each service from the server (one small request each, identified with a
  User-Agent; kept 90 s in memory and 2 min on the CDN, so visitors add no load; a 403 or 429
  counts as "can't tell", not down), cached per tab for 3 minutes; and every real request
  (`fetchWithRetry` after its retries, `watchedFetch` for puzzles and master games) reports a
  5xx or no answer, and clears it on the next good answer. Not when the browser is offline.
  Check again (at most one fresh server check per 20 s) and a close button per notice.
- Footer: "Not affiliated with chess.com or Lichess", Share, then Terms · Privacy · Credits ·
  Source; who made what lives on `/credits`.
- Credits and licenses (`/credits`, linked as Credits in the footer next to Source): the app's
  GPL license and source, Stockfish, chessground, chess.js, each piece set's author and license,
  the data sources, the main libraries and a trademark note. Full license texts of every shipped
  package are generated on install into `/third-party-licenses.txt`
  (`scripts/third-party-licenses.js`), and Stockfish's license ships next to the engine
  (`/engine/COPYING.txt`, `scripts/copy-engine.js`).
- Share the app (`ShareApp.svelte`): in the footer of every page, and on Today's "Done for
  today" card. Opens the phone's share sheet (Web Share) with the home page's link, or copies
  the link and says so; never the page you're on.
- Start-up splash (`src/app.html`): the logo drops in over a row of board squares that ripple
  while the app loads, drawn inline so it shows before any CSS or JavaScript; `+layout.svelte`
  fades it out once the app runs (shown at least 0.9 s so it doesn't flicker). Once per tab
  (sessionStorage), still with reduced motion, and it gives up after 8 s if the app never starts.
  Opened from the home screen it plays on every launch (iOS keeps sessionStorage between
  launches), and again when the app comes back after 30+ minutes away, since a home-screen app
  is usually resumed rather than reloaded.
- Motion (all off with reduced motion): page changes cross-fade (View Transitions, `onNavigate`
  in `+layout.svelte`), pages rise in (`.page-enter`), cards lift on hover, a wrong quiz move
  shakes (`.shake`), the vision score pops, Notebook notes ease in as you step.
- 25 themes, each inspired by something different and made for light and dark (recipes in
  `scripts/custom-themes.js`, listed in `$lib/themes.js` with a `group`). The picker lists them
  under six headings (`THEME_GROUPS`). Ideas came from award-winning editorial sites, well-loved
  code editor palettes, Pantone's colour of the year and current trends; each is our own take,
  with its own fonts, corners, background, card style and board:
  - **Clean & functional**: Forest (the default), Paper, Slate, Editorial (off-white and black,
    one orange, huge serif headlines, rules over cards).
  - **Serious & classic**: Manuscript, Tournament, Mocha (Mocha Mousse café tones).
  - **Nature & calm**: Matcha, Reef, Fjord (arctic calm, after Nord).
  - **Coder favourites**: Dusk Rose (after Rosé Pine), Groove (70s, after Gruvbox), Vampire
    (after Dracula), Neon City (after Tokyo Night).
  - **Pop culture**: Nebula, Arcade, Terminal, Noir, Vaporwave, Y2K (chrome and iridescence).
  - **Fun & silly**: Comic, Bauhaus, Bubblegum, Picnic, Rubber Duck.
  - A saved theme that's gone falls back to Forest.
- Premium touches every theme shares (`custom-themes/extras.css`): a soft pool of light from the
  top of the page, cards lighter than the page with a hairline edge and layered shadow (a lit top
  edge in dark mode), top-lit main buttons, boards (`[data-board]`) framed with a deep shadow.
- The footer sits at the bottom of the screen on short pages (`+layout.svelte`).
- Board coordinates sit above the pieces, small and in the square corners (`layout.css`), so a
  piece on the edge never hides them.
- Header tabs on wider screens, a bottom bar on phones (`$lib/nav.ts`), toasts (`$lib/toaster`).
- Theme-safe colour utilities (`text-accent`, `text-muted`, ...) with contrast checked for every
  theme; `npm run lint` fails on raw Tailwind colours.

## Profile settings

- **Board style:** every board color and piece set, the unlocked ones to pick from and the rest
  with the level that unlocks them (`BoardStylePicker`, shared with Rank & rewards). The level
  comes from the account's XP (`profile/+page.server.js`) or this browser's, whichever is ahead.
- **Preferences** and **Accessibility**, saved on this device (`$lib/preferences.svelte.ts`, from
  the template's "Device preferences" recipe): sounds, haptics, text size (normal, large, larger),
  reduce motion, underline links, and board coordinates. The page-wide ones are set on `<html>`
  by `app.html` before the first paint and styled in `layout.css`.
- **Haptics** (`$lib/haptics.ts`, the "Pull to refresh and haptics" recipe): a tick on every
  button and tab on phones (Android vibrates; iPhones use the switch trick), a tick as a piece
  lands, and `buzz()` patterns for a right answer, a wrong one and a win (level up, quest,
  achievement, board vision answers).

## Where you leave the book

- On the Openings page, **Where you leave the book** (`OpeningDeviations.svelte`,
  `$lib/deviations.ts`): the first move of each game that isn't in any named line, when it was
  yours (your opponent leaving first doesn't count). Grouped by position and move, shown when it
  happened in 2+ games, costliest first (points vs. expected).
- Tap one for the position with your move (red) and the book's main moves (green, ranked by how
  many named lines continue that way), your record with it, and a link to study the opening.
- `bookMoves` maps every book position to its moves, merging the lines into a tree so each
  position is played once (about half a second, once a visit, after the page has drawn).

## Your clock

- Games keep their clock times: chess.com's `[%clk]` comments and time control
  (`clockFromPgn` in `$lib/games.ts`), Lichess's `clocks=true` (`$lib/lichess.ts`). Games saved
  before this are fetched again once (`hasClocks` in `player.svelte.ts`).
- The Blunders page's **Your clock** card (`ClockInsights.svelte`, `$lib/clock.ts`): blunders per
  100 moves with time to think, low on time (under 10% of the clock or 10 s) and moving fast
  (under 2 s after the opening, with time left), over the checked games. When one is 1.5× the
  calm rate or worse, it says so with a tip (an increment and a time budget, or a two-second
  blunder check). With too few moves in a hurry, it says that instead of guessing.

## Pins

- A pin on every card in Tools, Library topics, Openings & defences and the Notebook puts it in a
  **Pinned** section at the top. Pinned cards get ‹ › to rearrange them.
- Saved on the device and, signed in, on the account (`$lib/pins.ts`, `$lib/pins.svelte.ts`,
  `/api/pins`: one `player_data` row with an empty player, like the Notebook). The copy changed
  last wins. Pins for things that no longer exist are skipped.
- Cards are one link (a stretched `::after`) so the pin buttons can sit on top of them.

## Tools

Open to everyone at `/tools` (a Tools tab in the nav), no account needed.

- **Board vision** (`/tools/vision`, `$lib/vision.ts`): 30-second rounds on an empty board with
  no coordinates, from White's or Black's side. "Find the square" names one to tap; "Name the
  square" circles one and offers four names, mixed with the squares it's easy to confuse it with.
  The best score per drill and side is kept on this device. A king and "White's side (you)" /
  "Black's side" above and below the board say which way it faces. The board shows only while a
  round is on; before and after, the page is the setup card and your progress.
- Board vision progress (`VisionProgress.svelte`, maths in `$lib/visionStats.ts`): every answer
  (square asked, square given, time) and every round is kept on this device (IndexedDB
  `vision-log`, capped). Under the drill, per side and drill: rounds, best, % right and time per
  answer; a heatmap board (red often wrong, green known, the % on each square); scores round by
  round and % right by file and by rank (LayerChart, themed by `layerchart/skeleton-5.css`); the
  squares to work on and the squares you mix up.
  - **Accuracy trend**: % right each round and over the last 5 (`scoreSeries`), with "94% over
    your last 5 rounds, up 19 points on the 5 before" (`accuracyTrend`).
  - **My weak spots**: a switch above Start drills only your 12 most-missed squares for that
    drill and side (`weakSet`, needs 4+). Answers still count per square, so squares drop off as
    you learn them; these rounds (`weak: true`) stay out of the score and accuracy trends and your
    best.
- Every board re-measures where it is on each press (`Board.svelte`): chessground only re-measures
  on resize or scroll, so when something appeared above a board (the vision timer), taps landed a
  square off.
- **Board and notation** (`/tools/board`, `$lib/notation.ts`): move for both sides or play
  Stockfish (Easy, Club, Strong: `strength()` from `$lib/rematch.ts`), from the start or a pasted
  FEN or PGN. Take back, flip, new game. The moves, PGN (with headers, and SetUp/FEN for a set-up
  position) and FEN update as you play, each one tap to copy.
- **Guess the move** (`/tools/guess`, `$lib/guess.ts`): play through a real master game from one
  side and guess each of its moves. Pick a side and an opening (or Surprise me); `findGame` asks
  Lichess's masters database (`explorer.lichess.ovh`, in the CSP) for the top games after that
  opening and takes one your side didn't lose. Guessing starts past the opening (move 7 at the
  earliest), up to 20 guesses. The master's move scores 3; a different one is judged by Stockfish
  (`verdict`: within 3% winning chances of the master's move is as good, 2; within 8% playable,
  1). Your move shows as an arrow beside theirs. Players stay hidden until the end, which lists
  every guess; your best % is kept on this device.
- **Woodpecker** (`/tools/woodpecker`, `$lib/woodpecker.ts`): the Woodpecker Method. Pick a
  theme (any tactic, forks, pins, mate in 2...), difficulty and size (20/30/50); the set comes in
  one request from Lichess's puzzle batch API (`puzzleBatch` in `$lib/puzzles.ts`) and is kept on
  this device (IndexedDB `woodpecker`). Cycles solve it in order: your moves are checked along
  the whole line (`isSolverMove`; any mate counts), the other side replies by itself; a wrong
  move or Show me makes it a miss for that cycle. The clock runs only while a puzzle is up and
  the page is in view. After each cycle: a table of every cycle's time (and % of the last) and
  clean solves, and the aim for the next, half the last time (`targetMs`, never under 2 s a
  puzzle or over the last time). New set asks first, since it replaces the cycles.
- **Threat spotter** (`/tools/threats`, `$lib/puzzles.ts`): a Lichess puzzle seen from the side
  that just blundered (`lichess.org/api/puzzle/next`, no account). You play your opponent's best
  reply; right is the puzzle's move or any mate in one. Then step through the whole punishment
  (`LineSteps.svelte`). Easier / Normal / Harder; score, streak and best streak (kept in this
  browser). The next position loads while you look at the answer.
- **Calculation drill** (`/tools/calculate`, `$lib/calculate.ts`): a Lichess puzzle with a 3-move
  or 4+-move forcing line (`angle=long` / `veryLong`), Easier / Normal / Harder. The board stays
  still; you type the whole line (your moves and the replies) and see each move parsed as you
  type (`parseLine`: move numbers, + # ! ? and UCI are fine). `gradeLine` counts the moves that
  match the puzzle's (another mate counts as complete) and names where the line went wrong; then
  step through the answer on the board. Timed, with a count of lines seen in full.
- **Endgame trainer** (`/tools/endgames`): nine endings (`$lib/data/endgames.ts`): mates with a
  queen, two rooks and a rook; king and pawn wins (king on the 6th, the spare tempo) and a hold
  with the opposition; queen against a pawn on the 7th; Lucena and Philidor. You play the side to
  move against Stockfish at full strength. `judge` (`$lib/endgames.ts`) ends it: mate, a
  promotion that keeps a clear win, or 20 moves held level for a draw. Letting the win (or the
  draw) slip shows Stockfish's reply as a red arrow, with Take it back. Each has a hint and,
  where there is one, a Library link. Finished ones get a tick (this browser).
  `npm run library:check` makes Stockfish confirm every position's goal.
- **Opening drill** (`/tools/openings`, `$lib/openingDrill.ts`): pick a side and an opening family
  (search, or any opening). You play your side; the other side answers from the book
  (`familyBook` cuts it to the family, `bookMoves` gives the moves), picked at random and more
  often where more named lines go (`pickReply`). A move that isn't book shows the book's moves as
  green arrows and you try again; Show me plays the main move. Ends where the book does, naming
  the line reached, with a first-try score. Lichess's opening explorer would give real game
  frequencies, but it now needs a login, so the weights come from the book.
- **Chess clock** (`/tools/clock`, `$lib/chessClock.ts`): presets from 1+0 to 30+0 or your
  own minutes and increment. Full screen, two tap halves (the far one upside down on a phone),
  Black's first tap starts White's clock, the increment is added after each move, tenths under
  20 seconds, pause, reset, Space on a keyboard, a buzz and sound when a flag falls, and a wake
  lock so the screen stays on. The running clock is a full-screen Skeleton Dialog.
- **Notebook** (`/notebook`, its own nav tab; `/tools/notebook` links redirect; `$lib/notebook.ts`):
  your own studies. A study is a position,
  a line of moves from it and a note on every step.
  - **Set up**: drag pieces from the trays (`BoardEditor.svelte`), tap a tray piece to place it
    square by square, the eraser, drag off to remove, side to move. Castling is allowed where king
    and rook are home (`setupFen`); `positionProblem` turns away missing kings, back-rank pawns and
    a side in check out of turn. Or paste a FEN, or a PGN whose {comments} become notes.
  - **Branches** (`$lib/noteTree.ts`): play a different move from any position and it starts a
    branch; nothing is replaced. A move can carry `variations` (other moves played instead, the
    PGN shape, so old studies read as they are); where you are is a path of forks plus a step.
    The move list is a tree: the main line in a row, each branch indented under the move it
    replaces. Where more than one move was noted, a "Next:" row picks which to follow. On a
    branch: Make this the main line (`promote`) and Delete this branch (`deleteFrom`, with Undo).
  - **Move menu**: in Write, right-click a move or press and hold it on a phone (Skeleton
    `Menu.ContextTrigger`, one menu for the whole list): Write a note on it, Play another move
    instead (goes to just before it, so the next move branches), Name this line and Make it the
    main line (in a branch), Copy the position (FEN), Delete from this move on (with Undo).
    Branches work for either side's moves.
  - **Line names and menus**: each branch in the move list has a ⋮ menu (Write): Name this line
    (`label` on its first move, `withBranchLabel`), Make it the main line, Delete this line (with
    Undo). Names show at the top of the branch and above the note in Play through.
  - **Write**: play moves for either side (`playOn`). A note per position, saved as you type.
    Stepping back shows how to branch ("play a different move here"); a new branch says the old
    line is still there.
  - **Drawing** (`$lib/marks.ts`): arrows and circles on any position, saved with it
    (`marks` on a move, `startMarks` on the start; `withMarksOn`). Right-click and drag on a
    computer; Draw for touch (tap two squares for an arrow, one twice for a circle; the same one
    again erases it). Four pens in the board's own colors (`--brush-*` in layout.css), Clear
    drawing. Shown in Play through. In PGN as Lichess's `[%cal …]` / `[%csl …]`, both ways.
    `Board.svelte` takes `marks` / `onmarks` and ignores chessground wiping the drawing on a
    plain click.
  - **Play through**: step with the buttons or ← → Home End, the note on each step, the
    "Next:" row at forks.
  - **Quiz**: pick a side; any move you noted counts, and the other side picks one of your noted
    replies at random, so each run can take a different branch. Show the note (a hint) or Show
    me (the move as an arrow); first-try score at the end.
  - **Review schedule** (spaced repetition, the blunder cards' boxes): a finished quiz sets when
    the study comes back (`reviewStudy` in `$lib/notebook.ts`). All first try moves it up a box
    (10 min, 1, 3, 7, 14, 30 days); one slip at 80%+ keeps its box; worse starts over. Saved on
    the study as `review` without touching `updated`, and merged on its own (the later quiz wins),
    so a quiz on one device never overwrites an edit on another (`mergeStudies`).
  - The Notebook list shows **Due for review** with a Quiz link (`?quiz` opens the quiz as the
    study's side), and each quizzed study says when it's back. Never-quizzed studies aren't
    scheduled.
  - PGN in and out keeps branches as (variations) (`movetext`, `readMovetext`; chess.js drops
    them on import).
  - A FEN and PGN panel beside the board, live: the position being laid out in Set up; the PGN
    (notes as comments) or the shown step's FEN otherwise, one tap to copy.
  - Formatted notes (`$lib/noteFormat.ts`, `NoteEditor.svelte`, `NoteText.svelte`): a toolbar
    for bold, italic, headings, lists, a key-idea callout ("> "), Insert move (the move on the
    board), the move marks !! ! !? ?! ? ?? and evaluation signs (+− ± ⩲ = ⩱ ∓ −+ ∞, a Skeleton
    Menu), text colours (red, green, gold, the theme's: `{red:text}`, a Skeleton Menu) and
    highlights (`==text==`); ⌘B / ⌘I too; a live preview. Moves typed in a note (Nf3, exd5, O-O) stand out, coloured by the mark after
    them. Parsed into pieces, never HTML, so a note can't inject anything.
  - Show legal moves switch (Write and Quiz, kept on this device): `Board.svelte`'s `dests`.
  - Haptics: a buzz for right, wrong and the line's last move in the quiz, a tick as pieces land.
  - Delete with a confirm. Kept in this browser
    (`$lib/notebook.svelte.ts`) and, signed in, on the account (`/api/notebook`: one `player_data`
    row with an empty player). On load the copies merge per study, the one edited last winning;
    deleted studies stay as stubs so the deletion reaches other devices (`mergeStudies`).
- `Board.svelte` gained `onselect` (any square tapped) and `coordinates` (hide the a-h / 1-8).

### Eval bar

- A **Show evaluation** switch on the Board and notation tool and in the Notebook (Write and Play
  through; never in the quiz, where it would give the answer away) puts Stockfish's bar beside
  the board, with the score (+1.3, M3) next to the switch. Remembered on the device (`eval-bar`).
- `EvalBar.svelte` runs its own engine, waits 250 ms after a move so stepping through doesn't
  queue searches, drops stale results, and knows mate and draws without the engine. The fill uses
  Lichess's win-chance curve (`$lib/evalBar.ts`), so big leads don't slam the bar shut.

## App icon

- Added to a phone's home screen or the Mac Dock, the app shows its logo and opens in its own
  window: `static/manifest.webmanifest`, `apple-touch-icon.png` and `icon-*.png` (rendered from
  `favicon.svg` on its dark background), linked in `src/app.html`.

## Security

- Content-Security-Policy in `vite.config.ts`, plus frame, sniffing, referrer, HTTPS,
  Permissions-Policy and Cross-Origin-Opener-Policy headers in `hooks.server.js`.
- JSON endpoints only take `application/json` bodies, capped in size before they're read whole
  (`readJson` in `$lib/server/body.js`: 100 KB by default, 2 MB for progress).
- Progress is only saved for the chess account you've linked (`/api/players/[player]`, 403
  otherwise), so no one can fill the database with made-up players.
- The Lichess lesson iframe is sandboxed and sends no referrer.
- Browsers keep the engine and piece images for a week (`netlify.toml` headers) instead of
  asking for them again on every visit.
- `overrides` in `package.json` hold Neon Auth's bundled better-auth and zod at patched versions
  until Neon's own pins move past the advisories.

## Player page

- `/u/[username]`: the last 6 months of games (up to 400) from chess.com's public API
  (`$lib/chesscom.ts`, `$lib/games.ts`; past months cached in IndexedDB) or, for
  `/u/name@lichess`, Lichess's games export (`$lib/lichess.ts`, streamed with a running count,
  cached and topped up after 15 minutes). The link page picks the site (`$lib/source.ts`); the
  `@lichess` key keeps each site's saved data and account copy separate. Lichess speeds map onto
  the same time controls (classical added; correspondence counts as daily).
- Busy sites: 429s, 5xx and dropped connections are retried twice with backoff (`Retry-After`
  honoured, `$lib/fetchRetry.ts`). A month that still fails is skipped; the rest show, with a
  notice and a Retry button for just what's missing (`player.missing`, `retryMissing`).
- Runs in the browser only (`ssr = false`); everything is saved on the device (`$lib/storage.ts`)
  and to the account (`player_data`, one row per player and kind) through
  `/api/players/[player]` (`$lib/sync.ts`): opening a player merges the account's copy with the
  browser's (`$lib/merge.ts`: every card, the more-answered progress per card, the later streak),
  and every save goes to both. Clearing cards (Clear on Blunders, after a dialog that says so) clears the account’s copy too.
- Time control picker (rapid, blitz, bullet, daily, all) under the header: every tab (openings,
  blunder search, cards, reviews, daily session) looks at just those games. Defaults to the one
  they play most; the pick is remembered per player on this device (`$lib/timeControl.ts`,
  `player.timeControl`).

## Player stats

- A **Stats** tab on every player (`/u/[username]/stats`, maths in `$lib/playerStats.ts`), from
  the games already loaded (up to 400 over 6 months) in the picked time control.
- **What your games say**: plain-words takeaways, shown only with enough games (`insights`):
  losses on time, scoring worse right after a loss (same sitting, 30 min), a weaker colour, a
  weak time of day, dropping points to lower-rated players.
- Tiles (games, score, rating now and change, peak), rating over time (LayerChart; with All, the
  most played time control), results by colour and by opponent strength, how wins and losses
  end, score by time of day, and runs and habits (longest runs, after-a-loss score, average game
  length, best win).
- Games now keep how they ended (`Game.ending`: mate, resign, time, abandon, draw kinds) for both
  sites; games saved before that are fetched again once, like clocks were.

## Blunder flashcards

- **Why it fails:** after a wrong answer (or Show answer), a panel under the answer plays out how
  the move gets punished, one move at a time on the board, numbered, with the opponent's moves in
  red. The game's own move uses the refutation saved at analysis; a different wrong move gets the
  engine's line from grading (`grade()` in `$lib/grade.ts` returns it, `walkLine` in
  `$lib/refute.ts` turns it into board positions, `CardDrill.svelte` shows it).
- **What you thought:** before the answer, "What were you thinking?" opens a box to write down
  your reasoning in the game. It's saved when you answer and shown as **What you thought** under
  the engine's idea on every later review; edit or add one after answering too. Notes are saved
  data (`notes`, card id → `{text, at}`, up to 500 characters): `player.saveNote`, merged per card
  by the later edit (`mergeNotes` in `$lib/merge.ts`), synced to the account like the rest.

- The Blunders tab, in order: counts and Review, Bosses, Your patterns folded to its one-line
  summary (a Skeleton Collapsible; open while one of its filters is on), the cards, then the
  clock insights and Find blunders (which stays above the cards while a check runs or before
  there are any).
- Stockfish (`$lib/engine.ts`, a Web Worker) checks every move; a drop of 15+ points in winning
  chances that wasn't the engine's move becomes a card (`$lib/analysis.ts`).
- Cards are tagged by kind and phase (`$lib/tactics.ts`), explained in words (`$lib/explain.ts`),
  and come back on a spaced-repetition schedule (`$lib/review.ts`, `/u/[username]/review`).
- A move other than the engine's counts as right when it keeps the winning chances within 5
  points of the position's value: the engine checks it (`$lib/grade.ts`) and shows its own move
  as also good.
- New losses check themselves: opening a player picks up games played since (the current month
  is refetched after 15 minutes) and checks up to 10 losses that ended after the first visit on
  this device, then says how many cards it found (`player.checkNew`). Older games stay manual.
- Missed wins: the opponent blundered and the player didn't punish it.
- Any card can be shared as a picture (`$lib/share.ts`, `ShareCard.svelte`).

## Openings

- Named from lichess-org/chess-openings by position (`$lib/openings.ts`, `$lib/family.ts`).
- Each family and line shows the record and the points lost against the Elo expectation; each line
  has a lesson to step through and then play from memory (`LessonPlayer.svelte`).

## Daily session

- `/u/[username]/today`: due cards mixed with the costliest opening lines, with a day streak
  (`$lib/daily.ts`).

## Phones: one screen per drill

- While a drill runs (Review, a boss fight, Today's session), phones hide the player header,
  time control and tabs (`$lib/focus.svelte.ts`, `useFocus`). Progress, combo and hearts share one
  row, the board shrinks on short screens, and after an answer the verdict and Next sit right under
  the board (`CardDrill.svelte`). Each new card scrolls back into view.
- Swipe to the next card: once a blunder card is answered, a sideways swipe throws it off the
  screen and the next one is waiting underneath (`SwipeAway.svelte`, which holds any content).
  The same goes for opening steps in Today, the Library quiz, the Threat spotter and the
  Calculation drill (their next puzzle is already loaded underneath). Library topics turn like
  pages: left for the next one, right for the one before.
  Not before the answer, when dragging moves the pieces (`data-own-drag` on the board). Up and
  down still scrolls, Next still works, and with a mouse you drag the board so text stays
  selectable. On touch screens the first card of a visit leans to the side to show it.
- Board coordinates are sized from the board (a CSS size container in `layout.css`).
- A back-to-top arrow shows after scrolling down (`BackToTop.svelte`).
- On touch screens every button, icon button and chip has a 44px tap area: an invisible `::after`
  in `layout.css` (base layer), so nothing moves. Small one-offs use the `tap-target` utility.

## Weakness bosses and boss fights

- Each kind of blunder with cards (hung piece, allowed fork...) is a boss (`$lib/bosses.ts`).
  Its HP is the right answers its cards still need before they're learned (top two boxes): 5 for a
  new card. Every right answer is a hit; a miss sends that card back to box 0, so the boss heals,
  and new blunders of that kind add HP. Beaten once every card is learned.
- The current boss is the one with the most HP, skipping Positional. Today shows it with its HP
  bar (`BossCard.svelte`); Blunders lists every boss, beaten ones crossed out with a trophy.
- Fight boss (`/u/[name]/fight?type=...`): a round of up to 8 of its unlearned cards, closest to
  learned first (`fightCards`), with 3 hearts. A hit shakes the boss and takes 1 HP; a miss costs
  a heart. Finish with a heart left: +25 XP, +100 more for its last HP. Out of hearts: retreat and
  try again.

## Rematch Past You

- `/u/[name]/rematch` (`$lib/rematch.ts`): a lost game with a blunder card, from the position
  before its first big blunder. You play your side against Stockfish set near that opponent's
  rating (`UCI_Elo` from 1320, a low skill level and shallow search below; `Engine.configure`).
- It ends after 10 of your moves, once your winning chances pass 90% or 10%, or when you stop.
  A second, full-strength engine then compares your winning chances with Past You's at the same
  point of the real game (0 if the game was already lost by then). 10 points better wins: +40 XP.
- Results are saved and synced (`rematches` kind, merged by result) for "You 7 – Past You 3 this
  week"; the result shows this time's moves next to the real ones. Today links to it.

## Daily quests

- Three small goals a day on Today (`$lib/quests.ts`, `QuestsCard.svelte`), picked from what fits
  the player: cards right, a boss's cards right, right in a row, a clean opening line, a boss
  fight round, finishing the session. Seeded by day, so they stay the same all day.
- Answers, clean lines, fight wins and finishing the session count toward them
  (`player.quest`). Each one done is +30 XP and all three +50 more, with one short toast.
- Saved and synced like the streak (`quests` kind): different copies of the same day keep the
  one further along. A set picked before the player had any cards is picked again once they do.

## Achievements and sounds

- 17 badges for milestones (`$lib/achievements.ts`): cards right, right in a row, cards learned,
  boss rounds and bosses, clean opening lines, streak days, quest clears, levels. Earned once, kept
  with the date.
- The store keeps running totals (`player.trophies`, saved and synced as the `trophies` kind: the
  higher totals and the earliest date win) and checks them after each answer, fight win, quest
  clear and session (`player.record`).
- Today's Achievements card shows the count and the one closest to unlocking; See all (next to
  the count) opens every badge (`Achievements.svelte`, Skeleton Dialog).
- Whatever one answer earns (quests, achievements) shows as one short toast, so they don't stack
  over the board.
- Sounds (`$lib/sound.svelte.ts`): short tones made with Web Audio, no files. A right answer
  (pitched up with the combo), a miss, a quest, an achievement, a level up. Every board knocks as
  a move lands, twice for a capture (`play.move`, from `Board.svelte` when its last move changes). The Sounds switch in
  Rank & rewards turns them off on this device.

## XP, combos and levels

- Right answers earn XP (`$lib/xp.ts`): 10 a card, +5 the first time a card is ever seen, +10 for
  a card missed before, 25 for an opening line with no mistakes. Nothing for wrong answers or time.
- Every 3 right in a row raises a combo multiplier (x2, x3, up to x5); a miss resets it
  (`ComboMeter.svelte` during Today and Review sessions).
- Levels from total XP (100 XP, then 50 more each level), shown on Today and in the player header
  (`LevelBar.svelte`); the end of a session shows XP earned and the best combo.
- Saved per player like the streak (`player.xp`), synced to the account (the higher total wins).
- Ranks (`$lib/ranks.ts`): a chess title every few levels, Patzer (1) up to Grandmaster (30).
- Reaching a level by answering opens a celebration (`LevelUpDialog.svelte`, `player.levelUp`):
  confetti, the new rank if there is one, and what it unlocked.
- Unlocks: board colors by level (Wood, then Tournament at 2, Ocean at 4... Champion at 20). The
  level bar in the player header and on Today is a button that opens Rank & rewards
  (`Rewards.svelte`, Skeleton Dialog): the ranks ladder and the boards, locked ones with their
  level. The pick is kept on this device and applied to every board (`$lib/boardTheme.svelte.ts`).
- 12 board colors and 10 piece sets (`PIECE_SETS` in `$lib/ranks.ts`): Classic and Merida from the
  start, then Chessnut, Celtic, Pixel, Spatial, Papercut, Totoy, Fantasy and Rhos as you level.
  The pieces are Lichess's open-source sets, unchanged, in `static/pieces/` with their authors and
  licenses (`CREDITS.md`, and the credit line in Rank & rewards); only sets whose license fits this
  GPL app. A set other than Classic is one injected `<style>` pointing chessground at its SVGs.
  The share picture keeps Classic.

## Library

- `/library` has two sections, picked with a SegmentedControl at the top (`?section=openings`):
  - **Topics**: chess ideas (tactics, strategy, endgames) with examples, puzzles and a quiz
    (`$lib/data/library.ts`, `$lib/library.svelte.ts`), filtered by category chips and shown
    under a heading per category (with All picked), so cards don't repeat it; a puzzle icon by
    the title marks topics with a puzzle. Pinned topics come first and keep their category chip.
    No username needed. `npm run library:check` checks every puzzle.
  - **Openings & defences** (`OpeningGuide.svelte`, `$lib/data/openingGuide.ts`): 20 openings
    worth knowing first, grouped as Openings for White, Defences to 1.e4 and Defences to 1.d4.
    Each has a small board after its main moves, the moves and the idea behind it, and **Drill
    it** opens the opening drill on that family and side (`/tools/openings?family=…&color=…`).
    Tests check every line is legal and every drill family is in the book.
- Both searches use `ClearableInput`.
- Lichess Practice lessons (`$lib/studies.ts`, `LichessStudy.svelte`): 15 concepts and the mate
  and fork bosses (on the fight's ready screen) offer a lesson from Lichess Practice, credited to
  its author with links to the study and their profile. It's Lichess's own embed
  (`lichess.org/study/embed`), loaded only when the reader taps Load the lesson; nothing is copied.
  `frame-src` allows lichess.org in `vite.config.ts`. Every study and chapter id was checked
  against Lichess's API.
