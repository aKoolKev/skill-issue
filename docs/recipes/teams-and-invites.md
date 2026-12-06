# Recipe: Teams and invites

Built in: [aKoolKev/doneable](https://github.com/aKoolKev/doneable)

Shared workspaces with roles, invite links that work before the person has an account, and a workspace switcher.

## Read these files

- `src/lib/server/workspaces.js` — membership checks on every query
- `src/lib/server/invites.js` — hashed, sealed invite tokens
- `src/lib/components/Teams/`
- `src/routes/team/, src/routes/invite/[token]/`
- `src/hooks.server.js + profiles.js` — `ensureAccount` and the workspace cookie

## Adds

- Packages: none
- Environment: none
- Tables: `workspaces`, `workspace_members`, `workspace_invites`

## Watch out

Big recipe: decide early if the app needs it, because every table then hangs off a workspace instead of a user.
