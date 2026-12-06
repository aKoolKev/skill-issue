# Recipe: Email

Built in: [aKoolKev/doneable](https://github.com/aKoolKev/doneable)

Send mail from the app's Gmail inbox: to the owner (new sign-ups, reports) or to a user.

## Read these files

- `src/lib/server/mail.js` — `sendToOwner` and friends (nodemailer)
- `src/lib/contact.ts` — the inbox address

## Adds

- Packages: `nodemailer`
- Environment: `GMAIL_APP_PASSWORD` (Google Account → Security → 2-Step Verification → App passwords)
- Tables: none

## Watch out

Never let a failed email fail the request: `mail.js` swallows errors and does nothing until the password is set.
