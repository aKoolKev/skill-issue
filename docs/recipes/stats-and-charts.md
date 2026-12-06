# Recipe: Stats and charts

Built in: [aKoolKev/doneable](https://github.com/aKoolKev/doneable)

Charts of the user's own activity, themed from Skeleton.

## Read these files

- `src/lib/components/Stats/StatsView.svelte, StatBars.svelte`
- `src/lib/stats.ts` — the numbers, tested in stats.test.ts
- `src/routes/stats/`

## Adds

- Packages: `layerchart`
- Environment: none
- Tables: none

## Watch out

Add `@import 'layerchart/skeleton-5.css';` to `layout.css` so charts follow the theme. Keep the maths in a pure `.ts` file with tests.

For ranked lists (top genres, top people), plain HTML bars need no chart library. See
`src/routes/app/stats/` and `src/lib/stats.ts` in
[aKoolKev/eri-dvd](https://github.com/aKoolKev/eri-dvd).
