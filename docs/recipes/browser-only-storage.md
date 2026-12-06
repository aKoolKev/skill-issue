# Recipe: Browser-only storage

Built in: [aKoolKev/skill-issue](https://github.com/aKoolKev/skill-issue)

Keep data on the device with no account: IndexedDB through idb-keyval.

## Read these files

- `src/lib/storage.ts` — wrapped get/set, safe in private windows

## Adds

- Packages: `idb-keyval`
- Environment: none
- Tables: none

## Watch out

Good for a no-sign-up mode or a cache. Nothing syncs between devices.
