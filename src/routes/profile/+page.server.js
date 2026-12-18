import { error, fail, redirect } from '@sveltejs/kit';
import { setUsername } from '$lib/server/profiles';
import { deleteAuthUser } from '$lib/server/neonAdmin';
import { and, eq } from 'drizzle-orm';
import { db } from '$lib/server/db';
import { playerData } from '$lib/server/db/schema';

// Names show in the greeting and header; long enough for anyone, short enough to fit
const NAME_MAX = 50;

// The profile page: who you are, when you joined, and your account settings.
/** @type {import('./$types').PageServerLoad} */
export const load = async ({ locals }) => {
	// hooks.server.js already sent signed-out users to /login; this check just tells TypeScript.
	if (!locals.user) error(401, 'Sign in to see your profile');
	// Your XP for the linked account (saved by $lib/sync.ts), for the level that unlocks board
	// colors and piece sets. The page also checks this browser's copy, which can be ahead.
	const me = locals.profile?.chessUsername;
	const [saved] = me
		? await db
				.select({ data: playerData.data })
				.from(playerData)
				.where(
					and(
						eq(playerData.userId, locals.user.id),
						eq(playerData.player, me),
						eq(playerData.kind, 'xp')
					)
				)
		: [];
	return {
		xp: typeof saved?.data === 'number' ? saved.data : 0,
		// The profile row is made on the first visit after sign-up, so it's when they joined
		memberSince: locals.profile?.createdAt.toISOString(),
		username: locals.profile?.username ?? '',
		// Shows the way into /admin; only accounts switched on by hand in the database
		isAdmin: locals.profile?.isAdmin === true
	};
};

export const actions = {
	// Change your display name. Neon Auth stores it, so it goes through locals.auth.
	updateName: async ({ request, locals }) => {
		if (!locals.user) error(401, 'Sign in to change your name');
		const name = String((await request.formData()).get('name') ?? '').trim();
		if (!name) return fail(400, { name, message: 'Name is required' });
		if (name.length > NAME_MAX) {
			return fail(400, { name, message: `Name must be ${NAME_MAX} characters or fewer` });
		}

		const { error: authError } = await locals.auth.updateUser({ name });
		if (authError) return fail(400, { name, message: authError.message ?? "Couldn't save" });
		return { saved: true };
	},

	// Pick or change your username
	updateUsername: async ({ request, locals }) => {
		if (!locals.user) error(401, 'Sign in to change your username');
		const username = String((await request.formData()).get('username') ?? '');
		const result = await setUsername(locals.user.id, username);
		if ('error' in result) return fail(400, { username, usernameMessage: result.error });
		return { usernameSaved: true };
	},

	// Delete the account for good. Neon Auth deletes the user; the database then deletes their
	// profile and every row that references them (on delete cascade in schema.js).
	// Asks for the password, so someone at an unlocked device can't do it in one tap.
	deleteAccount: async ({ request, locals, cookies }) => {
		if (!locals.user) error(401, 'Sign in to delete your account');
		const f = await request.formData();
		if (String(f.get('confirm') ?? '').trim() !== 'DELETE') {
			return fail(400, { deleteMessage: 'Type DELETE to confirm' });
		}
		const password = String(f.get('password') ?? '');
		if (!password) return fail(400, { deleteMessage: 'Enter your password' });

		// Check the password by signing in with it (Neon Auth has no separate check)
		const { error: wrong } = await locals.auth.signIn.email({ email: locals.user.email, password });
		if (wrong) return fail(400, { deleteMessage: 'That password isn’t right' });

		// Neon Auth's own delete-user is switched off, so through Neon's API ($lib/server/neonAdmin.js)
		try {
			await deleteAuthUser(locals.user.id);
		} catch (e) {
			console.error('Delete account failed:', e);
			return fail(500, { deleteMessage: 'Couldn’t delete your account. Try again in a minute.' });
		}

		// The sessions went with the user; clear their cookies too, then the signed-out home page
		for (const { name } of cookies.getAll()) {
			// secure: a __Secure- cookie can only be cleared by a Secure Set-Cookie, and SvelteKit
			// leaves Secure off on http://localhost
			if (name.includes('neon-auth')) cookies.delete(name, { path: '/', secure: true });
		}
		redirect(303, '/');
	}
};
