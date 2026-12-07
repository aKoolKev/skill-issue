# Recipes

Features already built in another app. The shell leaves them out; when an app needs one, read its card, then only the files it lists. Paths are in the GitHub repo named on the card (`aKoolKev/<repo>`), so `gh api` or a local clone both work.

When you improve a recipe in a later app, point its card at the newer files.

| Recipe                                                                | Built in              | What it gives you                                                                                                |
| --------------------------------------------------------------------- | --------------------- | ---------------------------------------------------------------------------------------------------------------- |
| [Profile pictures](recipes/profile-pictures.md)                       | doneable              | Upload a photo, crop it to a circle, store it in a Neon bucket, and show it everywhere through `UserAvatar`.     |
| [Push notifications](recipes/push-notifications.md)                   | doneable              | Phone and desktop alerts, even with the app closed. Only asks for permission when the user presses the button.   |
| [Notification bell](recipes/notification-bell.md)                     | doneable              | An in-app list of alerts with an unread count in the header.                                                     |
| [Email](recipes/email.md)                                             | doneable              | Send mail from the app's Gmail inbox: to the owner (new sign-ups, reports) or to a user.                         |
| [Install as an app](recipes/install-as-app.md)                        | doneable              | Add to Home Screen / Dock: a manifest, icons, a phone hint and an /install page with steps per device.           |
| [Teams and invites](recipes/teams-and-invites.md)                     | doneable              | Shared workspaces with roles, invite links that work before the person has an account, and a workspace switcher. |
| [Public profile and sharing](recipes/public-profile.md)               | rankify (Hear Me Out) | A page per user at /profile/[username] that others can visit, plus a Share button.                               |
| [Search an outside catalogue](recipes/search-outside-catalogue.md)    | rankify (Hear Me Out) | Look things up in a public API from the server, with timeouts, a small cache and paging.                         |
| [Stats and charts](recipes/stats-and-charts.md)                       | doneable              | Charts of the user's own activity, themed from Skeleton.                                                         |
| [Browser-only storage](recipes/browser-only-storage.md)               | skill-issue           | Keep data on the device with no account: IndexedDB through idb-keyval.                                           |
| [Scheduled jobs](recipes/scheduled-jobs.md)                           | doneable              | Run work on a timer: Netlify scheduled functions for frequent jobs, GitHub Actions cron for weekly ones.         |
| [Feedback to GitHub issues](recipes/feedback-to-issues.md)            | doneable              | A Feedback page that saves the message, emails it and opens a GitHub issue. Closing the issue tells the sender.  |
| [Admin page](recipes/admin-page.md)                                   | doneable              | Owner-only stats: active users, time used, devices, week by week.                                                |
| [Pull to refresh and haptics](recipes/pull-to-refresh-and-haptics.md) | doneable              | Native feel on phones: pull down to reload in the installed app, a light tick on taps.                           |
| [Device preferences](recipes/preferences.md)                          | doneable              | On/off switches saved in the browser, with a Preferences section on the profile page.                            |
| [Accessibility settings](recipes/accessibility.md)                    | skill-issue           | Text size, reduce motion and underlined links on the profile page, applied before the first paint.               |
| [Friends](recipes/friends.md)                                         | eri-dvd               | Add friends by username. Once they accept, browse each other's things, read-only, with a request dot on the tab. |
| [Random pick with a shuffle](recipes/random-pick.md)                  | eri-dvd               | "Pick for me": a random item from your list, revealed with a slot-machine poster shuffle.                        |
