// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	/** The deployed commit and build time (vite.config.ts define), for /admin */
	const __BUILD_SHA__: string;
	const __BUILD_TIME__: string;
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
