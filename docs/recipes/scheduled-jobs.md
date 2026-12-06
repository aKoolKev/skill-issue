# Recipe: Scheduled jobs

Built in: [aKoolKev/doneable](https://github.com/aKoolKev/doneable)

Run work on a timer: Netlify scheduled functions for frequent jobs, GitHub Actions cron for weekly ones.

## Read these files

- `netlify/functions/reminders.mjs` — every 5 minutes, calls the site only when work is due
- `src/lib/server/cron.js` — `Authorization: Bearer CRON_SECRET` check
- `.github/workflows/weekly-report.yml` — weekly Actions cron

## Adds

- Packages: none
- Environment: `CRON_SECRET` (in Netlify and as a repository secret)
- Tables: none

## Watch out

Neon's free plan counts compute while awake: don't wake the database every run if nothing is due.
