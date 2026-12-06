# Recipe: Random pick with a shuffle

Built in: [aKoolKev/eri-dvd](https://github.com/aKoolKev/eri-dvd)

A "Pick for me" button that chooses a random item from the user's own list (eri-dvd: an
unwatched film). Posters flick past like a slot machine, slow down, and the pick pops in with a
glow before its dialog opens.

## Read these files

- `src/lib/server/dvds.js`: `pickUnwatched` returns the pick plus up to 12 other candidates'
  images for the reel
- `src/routes/app/pick/+server.js`: `GET ?genre=&skip=`
- `src/lib/components/Dvd/PickShuffle.svelte`: the animation
- `src/routes/app/+page.svelte`: `pick()`, which wires the button, the shuffle and the dialog's
  Another button

## Adds

- Packages: none
- Environment: none
- Tables: none

## Watch out

- Order by `random()` only. A placeholder like `ORDER BY 1` sorts by the first column, so it
  always returns the same row (eri-dvd shipped this bug).
- Pass `skip` with the item just shown, so Another doesn't repeat it unless it's the only one
  left. Send `cache-control: no-store`.
- Decode the images before the reel starts (with a short timeout), or frames flash in
  half-loaded.
- Keep it short, about 2.5s in total, and skip it with reduced motion.
