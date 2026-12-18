import { DATABASE_URL, NEON_API_KEY, NEON_BRANCH_ID, NEON_PROJECT_ID } from '$app/env/private';

// Deleting a Neon Auth user. Neon Auth's own delete-user endpoint is switched off for Neon-managed
// auth (it answers 404, which the SDK reports as "User not found"), and the app's database role
// can only read neon_auth."user". So the server deletes through Neon's API instead
// (DELETE /projects/{project}/branches/{branch}/auth/users/{id}), with an API key that only the
// server sees. The database then deletes everything tied to the user (on delete cascade).

const API = 'https://console.neon.tech/api/v2';

/**
 * @param {string} path
 * @param {RequestInit} [init]
 */
async function neonApi(path, init = {}) {
	const key = NEON_API_KEY;
	if (!key) throw new Error('NEON_API_KEY is not set (README → Environment variables)');
	const res = await fetch(`${API}${path}`, {
		...init,
		headers: { authorization: `Bearer ${key}`, accept: 'application/json', ...init.headers }
	});
	if (!res.ok) throw new Error(`Neon API ${init.method ?? 'GET'} ${path}: ${res.status}`);
	return res.status === 204 ? null : res.json();
}

/**
 * The branch Neon Auth runs on: NEON_BRANCH_ID if set, otherwise the branch of the compute that
 * DATABASE_URL connects to (its host starts with the endpoint id, "ep-...").
 *
 * @param {string} project
 */
async function branchId(project) {
	if (NEON_BRANCH_ID) return NEON_BRANCH_ID;
	const host = new URL(DATABASE_URL ?? '').hostname;
	const endpoint = host.split('.')[0].replace(/-pooler$/, '');
	const { endpoint: info } = await neonApi(`/projects/${project}/endpoints/${endpoint}`);
	return /** @type {string} */ (info.branch_id);
}

/**
 * Deletes a user from Neon Auth, and with it (on delete cascade) their sessions and every row the
 * app keeps for them. Throws if Neon refuses.
 *
 * @param {string} userId
 */
export async function deleteAuthUser(userId) {
	const project = NEON_PROJECT_ID;
	if (!project) throw new Error('NEON_PROJECT_ID is not set (README → Environment variables)');
	const branch = await branchId(project);
	await neonApi(
		`/projects/${project}/branches/${branch}/auth/users/${encodeURIComponent(userId)}`,
		{
			method: 'DELETE'
		}
	);
}
