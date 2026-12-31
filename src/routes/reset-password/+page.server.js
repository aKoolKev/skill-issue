import { fail, redirect } from '@sveltejs/kit';
import { destination } from '$lib/server/destination';
import { resetPassword, sendResetCode } from '$lib/server/passwordReset';

// Open to everyone: "Forgot password?" on /login, and Reset password on the Profile page.
export const load = ({ locals }) => ({ email: locals.user?.email ?? '' });

export const actions = {
	// Step 1: email a code
	send: async ({ request, url }) => {
		const email = String((await request.formData()).get('email') ?? '').trim();
		if (!email) return fail(400, { email, sent: false, message: 'Enter your email' });
		const message = await sendResetCode(url.origin, email);
		if (message) return fail(400, { email, sent: false, message });
		return { email, sent: true };
	},

	// Step 2: the code and a new password, then straight in
	reset: async ({ request, locals, url }) => {
		const f = await request.formData();
		const email = String(f.get('email') ?? '').trim();
		// Copied codes can come with spaces
		const otp = String(f.get('code') ?? '').replace(/\s/g, '');
		const password = String(f.get('password') ?? '');

		const message = await resetPassword(url.origin, { email, otp, password });
		if (message) return fail(400, { email, sent: true, message });

		// The password is changed either way; if signing in fails, /login is where to use it
		const { error } = await locals.auth.signIn.email({ email, password });
		redirect(303, error ? '/login' : destination(url));
	}
};
