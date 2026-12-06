# Recipe: Push notifications

Built in: [aKoolKev/doneable](https://github.com/aKoolKev/doneable)

Phone and desktop alerts, even with the app closed. Only asks for permission when the user presses the button.

## Read these files

- `src/lib/push.svelte.ts` — device support, on/off
- `src/lib/components/PushToggle.svelte`
- `src/service-worker.js` — receives the push and shows it
- `src/lib/server/notifications.js` — sending (web-push)
- `src/routes/app/notifications/push/+server.js` — saves a device subscription

## Adds

- Packages: `web-push`
- Environment: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`npx web-push generate-vapid-keys`)
- Tables: `push_subscriptions`

## Watch out

iPhone only allows push after the app is added to the Home Screen: pair with **Install as an app**. Usually built on top of **Notification bell**.
