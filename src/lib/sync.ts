// Copies what's saved about a player to the signed-in account (/api/players/[player]), so it
// survives clearing the browser and follows them to other devices. Quiet on failure: the browser
// copy is always saved first, and the next load merges whatever got through.
import type { Streak } from './daily';
import type { Notes, SavedBlunders } from './merge';
import type { Progress } from './review';

import type { QuestDay } from './quests';
import type { Trophies } from './achievements';
import type { RematchResult } from './rematch';

export interface Synced {
	blunders: SavedBlunders;
	progress: Progress;
	lines: Progress;
	streak: Streak;
	since: number;
	/** Total XP ($lib/xp.ts) */
	xp: number;
	/** Today's quests ($lib/quests.ts) */
	quests: QuestDay;
	/** Achievement totals and badges ($lib/achievements.ts) */
	trophies: Trophies;
	/** Rematch Past You results ($lib/rematch.ts) */
	rematches: RematchResult[];
	/** What you were thinking at each blunder ($lib/merge.ts) */
	notes: Notes;
}
export type Kind = keyof Synced;

const url = (player: string) => `/api/players/${encodeURIComponent(player)}`;

/** Everything the account has for this player, or null when it can't be reached */
export async function fetchSynced(player: string): Promise<Partial<Synced> | null> {
	try {
		const res = await fetch(url(player));
		return res.ok ? await res.json() : null;
	} catch {
		return null;
	}
}

// Saves come in bursts (a card answered every few seconds, the blunder search after every
// game), so each kind waits a moment and sends only its latest value
const WAIT_MS = 1500;
const pending = new Map<string, { timer: ReturnType<typeof setTimeout>; send: () => void }>();

/** Saves one kind to the account, after a short wait that later saves of the same kind reset */
export function pushSynced<K extends Kind>(player: string, kind: K, data: Synced[K]) {
	const key = `${player}:${kind}`;
	clearTimeout(pending.get(key)?.timer);
	const send = () => {
		pending.delete(key);
		const body = JSON.stringify({ kind, data });
		fetch(url(player), {
			method: 'PUT',
			headers: { 'content-type': 'application/json' },
			body,
			// Browsers cap keepalive bodies at 64 KB
			keepalive: body.length < 60_000
		}).catch(() => {
			// offline: the browser copy has it, and the next load merges it in
		});
	};
	pending.set(key, { timer: setTimeout(send, WAIT_MS), send });
}

/** Sends anything still waiting, e.g. when the page is being closed */
export function flushSynced() {
	for (const { timer, send } of [...pending.values()]) {
		clearTimeout(timer);
		send();
	}
}
