import { redirect } from '@sveltejs/kit';

// The Notebook moved from Tools to its own tab: old links to a study still land on it
/** @type {import('./$types').RequestHandler} */
export function GET({ params }) {
	redirect(308, `/notebook/${encodeURIComponent(params.id)}`);
}
