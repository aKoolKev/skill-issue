# Recipe: Profile pictures

Built in: [aKoolKev/doneable](https://github.com/aKoolKev/doneable)

Upload a photo, crop it to a circle, store it in a Neon bucket, and show it everywhere through `UserAvatar`.

## Read these files

- `src/lib/server/storage.js` — upload, delete, public URL (sharp resizes and strips metadata)
- `src/lib/components/PhotoUpload.svelte` — the picker on the profile page
- `src/lib/components/AvatarCropDialog.svelte` — the crop step
- `src/routes/profile/+page.server.js` — `setAvatar` / `removeAvatar` actions
- `src/lib/server/profiles.js` — `swapAvatarKey`
- `neon.ts` — the `avatars` bucket, `public_read`

## Adds

- Packages: `@aws-sdk/client-s3`, `sharp`, `svelte-easy-crop`
- Environment: `NEON_STORAGE_ENDPOINT`, `NEON_STORAGE_ACCESS_KEY_ID`, `NEON_STORAGE_SECRET_ACCESS_KEY`
- Tables: `profiles.avatar_key` (the object key, not the URL)

## Watch out

Add `https://*.neon.tech` to `img-src` in `vite.config.ts`. Netlify reserves the `AWS_` prefix, so the bucket keys use `NEON_STORAGE_*` names. Pass `avatarUrl` from `+layout.server.js` and the nav shows it.
