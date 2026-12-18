// Lichess's public API: free, no key, and it allows calls straight from the browser.
// https://lichess.org/api. Like chess.com, it asks for one request at a time.
import { PlayerNotFound, type Profile, type Ratings } from './chesscom';
import type { Color, Ending, Game, Result } from './games';
import { fetchWithRetry } from './fetchRetry';

const SITE = 'https://lichess.org';

/** One game as Lichess's NDJSON export sends it (only the fields this app reads) */
export interface LichessGame {
	id: string;
	variant: string;
	speed: string;
	createdAt: number;
	lastMoveAt: number;
	status: string;
	initialFen?: string;
	winner?: Color;
	moves?: string;
	/** Time left after each move, in centiseconds (asked for with clocks=true) */
	clocks?: number[];
	/** The time control, in seconds; missing for correspondence */
	clock?: { initial: number; increment: number };
	players: Record<Color, { user?: { name: string }; rating?: number; aiLevel?: number }>;
}

// Lichess's speeds, as this app's time controls: correspondence plays like chess.com's daily,
// and ultrabullet counts as bullet
const SPEEDS: Record<string, string> = {
	ultraBullet: 'bullet',
	bullet: 'bullet',
	blitz: 'blitz',
	rapid: 'rapid',
	classical: 'classical',
	correspondence: 'daily'
};

// Statuses that mean a draw; aborted games never started, so they're skipped
const DRAWS = new Set(['draw', 'stalemate']);
// Lichess's statuses, as an Ending ($lib/games.ts). "timeout" is leaving the game; a plain
// "draw" covers agreed draws and repetition alike, so it counts as agreed.
const ENDINGS: Record<string, Ending> = {
	mate: 'mate',
	resign: 'resign',
	outoftime: 'time',
	timeout: 'abandon',
	stalemate: 'stalemate',
	insufficientMaterialClaim: 'material'
};
const SKIP = new Set(['aborted', 'noStart', 'created', 'started', 'unknownFinish']);

async function getJson(url: string) {
	const res = await fetchWithRetry(url, { headers: { accept: 'application/json' } });
	if (res.status === 404) throw new PlayerNotFound();
	if (!res.ok) throw new Error(`Lichess answered ${res.status}`);
	return res.json();
}

/** The profile and current ratings, from one request */
export async function getUser(username: string): Promise<{ profile: Profile; ratings: Ratings }> {
	const data = await getJson(`${SITE}/api/user/${encodeURIComponent(username)}`);
	if (data.disabled || data.closed) throw new PlayerNotFound();
	const ratings: Ratings = {};
	for (const [speed, kind] of Object.entries(SPEEDS)) {
		const perf = data.perfs?.[speed];
		// Lichess shows a 1500 placeholder for speeds never played
		if (perf?.games && !(kind in ratings)) ratings[kind as keyof Ratings] = perf.rating;
	}
	return {
		profile: { username: data.username, url: `${SITE}/@/${data.username}`, title: data.title },
		ratings
	};
}

/** The game from `username`'s side, or null for games this app skips (variants, aborted) */
export function toGame(raw: LichessGame, username: string): Game | null {
	if (raw.variant !== 'standard' || raw.initialFen || SKIP.has(raw.status) || !raw.moves) {
		return null;
	}
	const color: Color =
		raw.players.white.user?.name.toLowerCase() === username.toLowerCase() ? 'white' : 'black';
	const them = raw.players[color === 'white' ? 'black' : 'white'];
	const result: Result = raw.winner
		? raw.winner === color
			? 'win'
			: 'loss'
		: DRAWS.has(raw.status)
			? 'draw'
			: 'loss';
	const moves = raw.moves.split(' ');
	return {
		id: `${SITE}/${raw.id}`,
		endTime: raw.lastMoveAt,
		timeClass: SPEEDS[raw.speed] ?? raw.speed,
		color,
		result,
		rating: raw.players[color].rating ?? 0,
		opponent: {
			username: them.user?.name ?? `Stockfish level ${them.aiLevel ?? '?'}`,
			rating: them.rating ?? 0
		},
		moves,
		ending: ENDINGS[raw.status] ?? (raw.status === 'draw' ? 'agreed' : 'other'),
		clock:
			raw.clock && raw.clocks?.length === moves.length
				? {
						base: raw.clock.initial,
						increment: raw.clock.increment,
						left: raw.clocks.map((cs) => cs / 100)
					}
				: null
	};
}

/**
 * The player's games since `since` (ms), newest first, up to `max`. Lichess streams them (about
 * 20 a second), so `onProgress` hears the count as they arrive.
 */
export async function getGames(
	username: string,
	since: number,
	max: number,
	onProgress?: (count: number) => void
): Promise<Game[]> {
	const params = new URLSearchParams({
		since: String(since),
		max: String(max),
		moves: 'true',
		clocks: 'true',
		tags: 'false',
		opening: 'false'
	});
	const res = await fetchWithRetry(
		`${SITE}/api/games/user/${encodeURIComponent(username)}?${params}`,
		{ headers: { accept: 'application/x-ndjson' } }
	);
	if (res.status === 404) throw new PlayerNotFound();
	if (!res.ok) throw new Error(`Lichess answered ${res.status}`);
	const games: Game[] = [];
	const read = (line: string) => {
		if (!line.trim()) return;
		const game = toGame(JSON.parse(line) as LichessGame, username);
		if (game) games.push(game);
	};
	// One game per line; a chunk can end part way through one, so keep the tail for the next
	const reader = res.body!.pipeThrough(new TextDecoderStream()).getReader();
	let rest = '';
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		const lines = (rest + value).split('\n');
		rest = lines.pop() ?? '';
		lines.forEach(read);
		onProgress?.(games.length);
	}
	read(rest);
	return games;
}
