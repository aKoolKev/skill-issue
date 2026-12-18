// The pins store ($lib/pins.ts): this device's copy in localStorage, and the account's through
// /api/pins when signed in. Pages call pins.open(signedIn) on mount; it's cheap after the first.
import { readLocal, writeLocal } from './storage';
import { emptyPins, isPins, mergePins, movePin, togglePin, type PinScope, type Pins } from './pins';

const KEY = 'pins';
const URL = '/api/pins';
// Reordering is a few quick clicks, so the account copy waits for a pause and sends the last one.
// Moving between pages keeps the timer; a tab closed inside the wait still has it on this device,
// and the next visit's merge sends it.
const WAIT_MS = 800;

class PinStore {
	data = $state<Pins>(emptyPins());
	private opened = false;
	private signedIn = false;
	private timer: ReturnType<typeof setTimeout> | undefined;

	async open(signedIn: boolean) {
		this.signedIn = signedIn;
		if (!this.opened) {
			const local = readLocal<unknown>(KEY, null);
			if (isPins(local)) this.data = local;
			this.opened = true;
		}
		if (!signedIn) return;
		try {
			const res = await fetch(URL);
			const remote: unknown = res.ok ? await res.json() : null;
			if (!isPins(remote)) return;
			const merged = mergePins(this.data, remote);
			this.data = merged;
			writeLocal(KEY, merged);
			if (merged !== remote) this.send();
		} catch {
			// offline: this device's pins are enough
		}
	}

	list(scope: PinScope): string[] {
		return this.data.scopes[scope] ?? [];
	}

	has(scope: PinScope, id: string) {
		return this.list(scope).includes(id);
	}

	toggle(scope: PinScope, id: string) {
		this.set(scope, togglePin(this.list(scope), id));
	}

	move(scope: PinScope, id: string, by: -1 | 1) {
		this.set(scope, movePin(this.list(scope), id, by));
	}

	private set(scope: PinScope, list: string[]) {
		this.data = { scopes: { ...this.data.scopes, [scope]: list }, updated: Date.now() };
		writeLocal(KEY, $state.snapshot(this.data));
		if (!this.signedIn) return;
		clearTimeout(this.timer);
		this.timer = setTimeout(() => this.send(), WAIT_MS);
	}

	private send() {
		clearTimeout(this.timer);
		this.timer = undefined;
		fetch(URL, {
			method: 'PUT',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ pins: $state.snapshot(this.data) })
		}).catch(() => {
			// offline: saved on this device, and the next load sends it
		});
	}
}

export const pins = new PinStore();
