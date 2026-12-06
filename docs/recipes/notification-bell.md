# Recipe: Notification bell

Built in: [aKoolKev/doneable](https://github.com/aKoolKev/doneable)

An in-app list of alerts with an unread count in the header.

## Read these files

- `src/lib/components/NotificationBell.svelte, NotificationItem.svelte`
- `src/lib/server/notifications.js` — list, mark read, create
- `src/lib/notifications.ts` — the rules, tested without a database
- `src/routes/app/notifications/` — endpoints

## Adds

- Packages: none
- Environment: none
- Tables: `notifications` (kept 30 days)

## Watch out

Load `countUnread` in `+layout.server.js` so the badge is on every page.
