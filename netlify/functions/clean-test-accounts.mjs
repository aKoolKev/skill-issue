import { neon } from '@neondatabase/serverless';

// Removes test accounts once their test is over. Browser tests sign up throwaway users with
// @example.com addresses (a domain reserved for examples, so no real person has one); a test
// needs its account only while it runs, so any older than a day is left over. Deleting the
// auth user cascades to its sessions, sign-in, profile and progress. /admin never counts them.
// Runs daily as a Netlify scheduled function; DATABASE_URL comes from the site's environment.
export const config = { schedule: '@daily' };

export default async () => {
	const sql = neon(process.env.DATABASE_URL);
	const removed = await sql`
		delete from neon_auth."user"
		where email ilike '%@example.com' and "createdAt" < now() - interval '1 day'
		returning id`;
	await sql`
		delete from neon_auth.verification
		where identifier ilike '%@example.com%' and "createdAt" < now() - interval '1 day'`;
	console.log(`Removed ${removed.length} test account(s)`);
	return new Response(null, { status: 204 });
};
