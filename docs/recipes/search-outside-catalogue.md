# Recipe: Search an outside catalogue

Built in: [aKoolKev/rankify](https://github.com/aKoolKev/rankify) (Hear Me Out)

Look things up in a public API from the server, with timeouts, a small cache and paging.

## Read these files

- `src/lib/server/deezer.js` — search with a timeout and an in-memory cache
- `src/lib/server/itunes.js` — a second source, cached a day
- `src/routes/api/search/+server.js` — paged search endpoint

## Adds

- Packages: none
- Environment: depends on the API (keys go in Netlify env, never in the browser)
- Tables: store the outside id on your own row, not the whole response

## Watch out

Call outside APIs only from the server. Add the API's image host to `img-src` in `vite.config.ts`.
