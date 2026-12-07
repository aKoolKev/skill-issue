# Recipe: Pull to refresh and haptics

Built in: [aKoolKev/doneable](https://github.com/aKoolKev/doneable)

Native feel on phones: pull down to reload in the installed app, a light tick on taps.

## Read these files

- `src/lib/components/PullToRefresh.svelte`
- `src/lib/haptics.ts` — `hapticsEverywhere`, including the iPhone switch trick
- For feedback that means something (a right answer, a wrong one, a win), skill-issue's
  `src/lib/haptics.ts` adds `buzz('right' | 'wrong' | 'win')` with a vibration pattern for each,
  and calls it next to its sounds (`src/lib/player.svelte.ts`). Its `Board.svelte` ticks as a
  piece lands

## Adds

- Packages: none
- Environment: none
- Tables: none

## Watch out

Both go in the root layout. Give a preference to turn haptics off (the Device preferences
recipe), and check it in `buzz` and `haptic` as well as the tap ticks.
