// Board vision: knowing every square by name without the coordinates printed on the board.
// Two drills (src/routes/tools/vision): find the square that's named, or name the square that's
// lit up. Each round lasts ROUND_SECONDS; the best score per drill and side is kept on this device.

export const FILES = 'abcdefgh';
export const RANKS = '12345678';
export const ROUND_SECONDS = 30;

export type VisionMode = 'find' | 'name';

/** A random square like "e4", never `not` (so the same square doesn't come twice in a row) */
export function randomSquare(rand: () => number = Math.random, not?: string): string {
	for (;;) {
		const square = FILES[Math.floor(rand() * 8)] + RANKS[Math.floor(rand() * 8)];
		if (square !== not) return square;
	}
}

/**
 * Four names to pick from for `square`, in a random order: the square itself and three it's easy
 * to mix up with (same file or rank, or the mirror image from the other side of the board).
 */
export function choicesFor(square: string, rand: () => number = Math.random): string[] {
	const file = FILES.indexOf(square[0]);
	const rank = RANKS.indexOf(square[1]);
	const near = [
		FILES[7 - file] + square[1],
		square[0] + RANKS[7 - rank],
		FILES[7 - file] + RANKS[7 - rank],
		...[-1, 1].flatMap((d) => [FILES[file + d] + square[1], square[0] + RANKS[rank + d]])
	].filter((s) => s.length === 2 && !s.includes('undefined') && s !== square);
	const picks = new Set<string>();
	for (const s of shuffle([...new Set(near)], rand)) {
		if (picks.size < 3) picks.add(s);
	}
	while (picks.size < 3) picks.add(randomSquare(rand, square));
	return shuffle([square, ...picks], rand);
}

function shuffle<T>(items: T[], rand: () => number): T[] {
	const out = [...items];
	for (let i = out.length - 1; i > 0; i--) {
		const j = Math.floor(rand() * (i + 1));
		[out[i], out[j]] = [out[j], out[i]];
	}
	return out;
}

/** Light or dark square: a1 is dark */
export const isLight = (square: string) =>
	(FILES.indexOf(square[0]) + RANKS.indexOf(square[1])) % 2 === 1;

/** Where the best score for a drill and side is kept (readLocal / writeLocal) */
export const bestKey = (mode: VisionMode, side: 'white' | 'black') => `vision-best:${mode}:${side}`;
