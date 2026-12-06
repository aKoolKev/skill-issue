# Recipe: Device preferences

Built in: [aKoolKev/doneable](https://github.com/aKoolKev/doneable)

On/off switches saved in the browser, with a Preferences section on the profile page.

## Read these files

- `src/lib/preferences.svelte.ts` — typed, reactive, localStorage-backed
- `src/routes/profile/+page.svelte` — the `prefSwitch` snippet with Skeleton Switch

## Adds

- Packages: none
- Environment: none
- Tables: none (per device); move to `profiles` if it must follow the account

## Watch out

If a preference hides something on first paint, read it in `app.html` too, so nothing flashes.
