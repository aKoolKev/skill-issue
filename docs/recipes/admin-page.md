# Recipe: Admin page

Built in: [aKoolKev/doneable](https://github.com/aKoolKev/doneable)

Owner-only stats: active users, time used, devices, week by week.

## Read these files

- `src/lib/server/admin.js` — `isAdmin` from `ADMIN_EMAILS`
- `src/lib/server/adminStats.js`
- `src/routes/admin/`
- `src/lib/components/ActivityPing.svelte + src/lib/server/activity.js` — usage counting

## Adds

- Packages: none
- Environment: `ADMIN_EMAILS` (comma-separated)
- Tables: `user_activity`, `user_devices`

## Watch out

Add `/admin` to `PROTECTED` and check `isAdmin` on the server too. Update the privacy page if you count usage.
