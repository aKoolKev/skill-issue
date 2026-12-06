# Recipe: Feedback to GitHub issues

Built in: [aKoolKev/doneable](https://github.com/aKoolKev/doneable)

A Feedback page that saves the message, emails it and opens a GitHub issue. Closing the issue tells the sender.

## Read these files

- `src/lib/server/feedback.js`
- `src/lib/server/githubIssues.js`
- `src/routes/feedback/`
- `src/routes/api/feedback/resolved/+server.js`
- `.github/workflows/feedback-resolved.yml`

## Adds

- Packages: none
- Environment: `GITHUB_ISSUES_TOKEN` (fine-grained, Issues: read and write, this repo only), `GITHUB_ISSUES_REPO`, `CRON_SECRET`
- Tables: `feedback`

## Watch out

Uses **Email** and **Scheduled jobs**. The token expires: put the date in your calendar.
