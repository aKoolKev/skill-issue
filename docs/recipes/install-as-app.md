# Recipe: Install as an app

Built in: [aKoolKev/doneable](https://github.com/aKoolKev/doneable)

Add to Home Screen / Dock: a manifest, icons, a phone hint and an /install page with steps per device.

## Read these files

- `src/lib/install.svelte.ts` — device detection and Chrome's install prompt
- `src/lib/components/InstallHint.svelte`
- `src/routes/install/`
- `static/manifest.webmanifest, icon-192.png, icon-512.png, icon-maskable-512.png, apple-touch-icon.png`
- `src/app.html` — the manifest and apple-touch-icon links
- `src/service-worker.js`

## Adds

- Packages: none
- Environment: none
- Tables: none

## Watch out

Call `install.init()` once in the root layout: the browser's prompt fires early and only once per page load. Add **Pull to refresh**, since the installed app has no reload button.
