import { fail, redirect } from '@sveltejs/kit';
import {
	checkNewUsername,
	ensureProfile,
	setChessUsername,
	setUsername
} from '$lib/server/profiles';
import { playerKey, USERNAME } from '$lib/source';
import { destination } from '$lib/server/destination';

// Names show in the greeting and header (same as the Profile page's)
const NAME_MAX = 50;

// Already signed in? Skip the login page.
export const load = ({ locals, url }) => {
	if (locals.user) redirect(303, destination(url));
};

export const actions = {
	signIn: async ({ request, locals, url }) => {
		const f = await request.formData();
		const email = String(f.get('email'));
		const { error } = await locals.auth.signIn.email({
			email,
			password: String(f.get('password'))
		});
		// Send the email back so the user doesn't retype it
		if (error) return fail(400, { email, message: error.message });
		redirect(303, destination(url));
	},

	signUp: async ({ request, locals, url }) => {
		const f = await request.formData();
		const email = String(f.get('email'));
		const name = String(f.get('name') ?? '');
		const rawUsername = String(f.get('username') ?? '');
		// The chess account, optional: linked now, or later from home or Profile. The browser has already
		// checked it exists on that site (login/+page.svelte); here, just its shape.
		const chessSource = f.get('chessSource') === 'lichess' ? 'lichess' : 'chesscom';
		const chessUsername = String(f.get('chessUsername') ?? '').trim();
		// Fields to send back on an error, so nothing has to be retyped (never the password)
		const kept = { email, name, username: rawUsername, chessSource, chessUsername };

		// Checked first, so a taken username doesn't leave a half-made account
		// Same cap as changing it on the Profile page
		if (name.trim().length > NAME_MAX) {
			return fail(400, { ...kept, message: `Name must be ${NAME_MAX} characters or fewer` });
		}
		const checked = await checkNewUsername(rawUsername);
		if ('error' in checked) return fail(400, { ...kept, message: checked.error });
		if (chessUsername && !USERNAME.test(chessUsername)) {
			return fail(400, { ...kept, message: 'That chess username doesn’t look right' });
		}

		const { data, error } = await locals.auth.signUp.email({
			name: name.trim() || email.split('@')[0],
			email,
			password: String(f.get('password'))
		});
		if (error) return fail(400, { ...kept, message: error.message });

		// Save the username on the new profile. If it fails (someone took it a moment ago), the
		// account still works: Profile asks for one.
		const userId = /** @type {{ user?: { id?: string } } | null} */ (data)?.user?.id;
		if (userId) {
			await ensureProfile({ id: userId });
			await setUsername(userId, checked.username);
			if (chessUsername) {
				await setChessUsername(userId, playerKey(chessSource, chessUsername).toLowerCase());
			}
		}
		// Home then goes to the linked account's Today page, or to home, which asks for one
		redirect(303, destination(url));
	},

	signOut: async ({ locals }) => {
		await locals.auth.signOut();
		// The home page reads the flag to show a "Signed out" toast (+layout.svelte)
		redirect(303, '/?signed-out');
	}
};
