import { NEON_AUTH_BASE_URL } from '$app/env/private';

// Resetting a password with a code Neon Auth emails (it sends the mail, so there's nothing to set
// up). A code rather than a link: it also works in the installed app, where a link would open the
// browser instead. Called directly because the SDK (0.6.0-beta) has the wrong path for the reset.

/** @type {Record<string, string>} */
const MESSAGES = {
	INVALID_OTP: 'That code isn’t right. Check the newest email.',
	OTP_EXPIRED: 'That code has expired. Send a new one.',
	TOO_MANY_ATTEMPTS: 'Too many wrong codes. Send a new one.',
	PASSWORD_TOO_SHORT: 'Password must be at least 8 characters',
	PASSWORD_TOO_LONG: 'That password is too long'
};

/**
 * What to tell the person when Neon Auth refuses.
 *
 * @param {string | undefined} code
 * @param {number} status
 */
export const resetErrorText = (code, status) =>
	MESSAGES[code ?? ''] ??
	(status === 429
		? 'Too many tries. Wait a minute, then try again.'
		: 'That didn’t work. Try again in a minute.');

/**
 * @param {string} path
 * @param {string} origin
 * @param {Record<string, string>} body
 * @returns {Promise<string | null>} what went wrong, or null
 */
async function post(path, origin, body) {
	try {
		const res = await fetch(`${NEON_AUTH_BASE_URL?.replace(/\/$/, '')}/email-otp/${path}`, {
			method: 'POST',
			headers: { 'content-type': 'application/json', origin },
			body: JSON.stringify(body)
		});
		if (res.ok) return null;
		const { code } = await res.json().catch(() => ({}));
		if (!MESSAGES[code]) console.error(`Password reset (${path}) failed:`, res.status, code);
		return resetErrorText(code, res.status);
	} catch (e) {
		console.error(`Password reset (${path}) failed:`, e);
		return resetErrorText(undefined, 0);
	}
}

/**
 * Emails a code. Also succeeds when no account has that email, so it can't be used to find out
 * who has one.
 *
 * @param {string} origin
 * @param {string} email
 */
export const sendResetCode = (origin, email) => post('request-password-reset', origin, { email });

/**
 * Saves the new password if the code is right.
 *
 * @param {string} origin
 * @param {{ email: string, otp: string, password: string }} fields
 */
export const resetPassword = (origin, fields) => post('reset-password', origin, fields);
