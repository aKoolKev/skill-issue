# Recipe: Friends

Built in: [aKoolKev/eri-dvd](https://github.com/aKoolKev/eri-dvd)

Add friends by username. They accept or decline, and then each of you can see the other's
things, read-only.

## Read these files

- `src/lib/server/friends.js`: search, ask, accept, drop, the list, the request count, and
  `friendShelf` (what a friend may see)
- `src/lib/server/db/schema.js`: the `friendships` table
- `src/routes/app/friends/`: the page and its actions, `search/+server.js`, and `[username]/`
  for a friend's read-only page
- `src/lib/nav.ts`, `TopNav.svelte`, `BottomNav.svelte` and `src/routes/+layout.server.js`:
  the request dot on the Friends tab (`requests: true`, `friendRequests`)

## Adds

- Packages: none
- Environment: none
- Tables: `friendships` (requester, addressee, accepted), with a unique index on
  `least/greatest` of the pair so there's one row whichever way round

## Watch out

- Search by username only, from 3 characters, at most 5 results: never by name or email, so it
  can't be used to look people up.
- A non-friend gets a 404 on a friend page, the same as a missing username.
- Pick the columns a friend sees on purpose. eri-dvd leaves out notes and watch dates.
- Asking someone who already asked you should accept their request, not make a second one.
- Needs usernames (the shell has them), and works best with
  [Profile pictures](profile-pictures.md).
