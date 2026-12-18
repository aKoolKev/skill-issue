// Which outside services are having trouble right now, for OutageBanner.svelte. Filled from
// /api/status when the app starts (at most every 3 minutes per tab) and from real requests
// failing or recovering ($lib/services.ts). A banner the user closes stays closed for the tab.
import { onHealth, type Health, type ServiceId } from './services';

const KEY = 'service-status';
const FRESH_MS = 3 * 60_000;

class Outages {
	health = $state<Partial<Record<ServiceId, Health>>>({});
	dismissed = $state<ServiceId[]>([]);
	checking = $state(false);
	private started = false;

	/** Services that are down or slow and not dismissed, worst first */
	get problems(): { id: ServiceId; health: 'down' | 'slow' }[] {
		const out: { id: ServiceId; health: 'down' | 'slow' }[] = [];
		for (const [id, health] of Object.entries(this.health) as [ServiceId, Health][]) {
			if ((health === 'down' || health === 'slow') && !this.dismissed.includes(id)) {
				out.push({ id, health });
			}
		}
		return out.sort((a, b) => (a.health === b.health ? 0 : a.health === 'down' ? -1 : 1));
	}

	/** Called once from the root layout */
	start() {
		if (this.started) return;
		this.started = true;
		onHealth((id, health) => {
			// A real request: an error marks it down; any answer means it's back
			if (health === 'down') this.health[id] = 'down';
			else if (this.health[id] === 'down') this.health[id] = 'up';
		});
		void this.check();
	}

	/** Asks the server how each service is doing (a cached answer is used if it's recent) */
	async check(force = false) {
		this.checking = true;
		try {
			let services: Record<string, Health> | undefined;
			if (!force) {
				try {
					const saved = JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
					if (saved && Date.now() - saved.at < FRESH_MS) services = saved.services;
				} catch {
					// Storage blocked: ask the server
				}
			}
			if (!services) {
				const response = await fetch(force ? '/api/status?fresh' : '/api/status');
				if (!response.ok) return;
				services = (await response.json()).services as Record<string, Health>;
				try {
					sessionStorage.setItem(KEY, JSON.stringify({ at: Date.now(), services }));
				} catch {
					// Storage blocked: fine, it's only a cache
				}
			}
			for (const [id, health] of Object.entries(services) as [ServiceId, Health][]) {
				// "unknown" (the server was turned away) says nothing either way
				if (health !== 'unknown') this.health[id] = health;
			}
			if (force) this.dismissed = [];
		} catch {
			// Our own server didn't answer: nothing to say about the others
		} finally {
			this.checking = false;
		}
	}

	dismiss(id: ServiceId) {
		this.dismissed = [...this.dismissed, id];
	}
}

export const outages = new Outages();
