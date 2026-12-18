import { defineEnvVars } from '@sveltejs/kit/env';

// The server's environment variables, read from $app/env/private (see .env.example for what
// each one is). All optional here: `npm run build` and CI run without a .env, and the code that
// needs one (db/index.js, auth.js, neonAdmin.js) says which is missing when it's used.
/** @param {string | undefined} value */
const optional = (value) => value || undefined;

export const variables = defineEnvVars({
	DATABASE_URL: { schema: optional },
	NEON_AUTH_BASE_URL: { schema: optional },
	NEON_AUTH_COOKIE_SECRET: { schema: optional },
	NEON_API_KEY: { schema: optional },
	NEON_PROJECT_ID: { schema: optional },
	NEON_BRANCH_ID: { schema: optional }
});
