# Recipe: Accessibility settings

Built in: [aKoolKev/skill-issue](https://github.com/aKoolKev/skill-issue)

An Accessibility section on the profile page: text size (normal, large, larger), reduce motion,
underline links. Saved per device and applied before the first paint, so nothing flashes.

## Read these files

- `src/lib/preferences.svelte.ts` — the [Device preferences](preferences.md) store, plus
  `TEXT_SIZES`, `applyPreferences` (mirrors the settings onto `<html data-text data-motion
data-links>`) and `motionReduced()` for code that animates (e.g. a chess board)
- `src/app.html` — the inline script's step 3 sets the same attributes before the page draws
- `src/routes/layout.css` — the "Preferences from the profile page" block at the end: root
  `font-size` for text size, no animations or transitions (spinners excepted) for reduce motion,
  underlines for text links in `main` and `footer`
- `src/routes/profile/+page.svelte` — the Accessibility section: a Skeleton SegmentedControl for
  text size and `prefSwitch` rows for the rest

## Adds

- Packages: none
- Environment: none
- Tables: none (per device)

## Watch out

- Text size only works if sizes are in `rem` (Tailwind's are). Check every screen at 320px with
  Larger on: long words and fixed-width pieces are what overflow.
- Reduce motion also has to cover animations that wait for the CSS to say "start": anything
  hidden until it animates in (confetti, reveals) stays hidden, which is what you want.
- Keep the setting names in `app.html` and the store in step; the script can't import the store.
