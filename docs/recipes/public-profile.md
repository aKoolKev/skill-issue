# Recipe: Public profile and sharing

Built in: [aKoolKev/rankify](https://github.com/aKoolKev/rankify) (Hear Me Out)

A page per user at /profile/[username] that others can visit, plus a Share button.

## Read these files

- `src/routes/profile/[username]/`
- `src/lib/share.js` — share sheet on phones, copy elsewhere

## Adds

- Packages: none
- Environment: none
- Tables: uses `profiles.username` (already in the shell)

## Watch out

Decide what is public per field. Signed-out visitors may see it, so keep the route out of `PROTECTED`.
