// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			auth: ReturnType<typeof import('$lib/server/auth').createAuth>;
			user: { id: string; email: string; name: string } | null;
			profile: import('$lib/server/profiles').Profile | null;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
