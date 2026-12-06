import { defineConfig } from '@neon/config/v1';

// Settings for the `neon` CLI (npx neon ...). Declare Neon services here: a recipe that needs a
// bucket adds it under buckets (see docs/recipes/profile-pictures.md).
export default defineConfig({
	auth: false,
	buckets: {},
	// Branch policy: per-branch tuning
	branch: (branch) => {
		if (branch.isDefault) {
			// Default branch: no overrides, uses project defaults
			return {};
		}
		if (!branch.exists) {
			// New non-default branches: auto-expire
			// Run `neon checkout <name>` to create a new branch with these settings
			return { ttl: '7d' };
		}
		// Existing branch: no changes
		return {};
	}
});
