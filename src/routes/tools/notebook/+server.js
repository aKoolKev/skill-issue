import { redirect } from '@sveltejs/kit';

// The Notebook moved from Tools to its own tab: old links still land on it
export function GET() {
	redirect(308, '/notebook');
}
