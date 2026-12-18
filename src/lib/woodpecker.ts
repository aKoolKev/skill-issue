// The Woodpecker Method (Smith and Tikkanen): one fixed set of puzzles, solved again and again,
// each cycle faster, until the patterns are automatic. A set is fetched once from Lichess
// ($lib/puzzles.ts) and kept on this device (/tools/woodpecker).
import type { Difficulty, Puzzle } from './puzzles';

export const SET_SIZES = [20, 30, 50] as const;

/** Lichess puzzle themes to build a set from */
export const THEMES = [
	{ value: 'mix', label: 'Any tactic' },
	{ value: 'fork', label: 'Forks' },
	{ value: 'pin', label: 'Pins' },
	{ value: 'mateIn2', label: 'Mate in 2' },
	{ value: 'discoveredAttack', label: 'Discovered attacks' },
	{ value: 'hangingPiece', label: 'Loose pieces' }
] as const;
export type Theme = (typeof THEMES)[number]['value'];

/** One puzzle in one cycle: solved without a slip, and how long it took */
export interface Solve {
	right: boolean;
	ms: number;
}

export interface Cycle {
	started: number;
	/** Set when the last puzzle is done */
	finished?: number;
	/** By puzzle id, in the order solved */
	solves: Record<string, Solve>;
}

export interface WoodSet {
	id: string;
	created: number;
	theme: Theme;
	difficulty: Difficulty;
	puzzles: Puzzle[];
	cycles: Cycle[];
}

export function newSet(
	puzzles: Puzzle[],
	theme: Theme,
	difficulty: Difficulty,
	now = Date.now(),
	id: string = crypto.randomUUID()
): WoodSet {
	return { id, created: now, theme, difficulty, puzzles, cycles: [] };
}

/** The cycle being worked on: the last one if it isn't finished */
export function openCycle(set: WoodSet): Cycle | undefined {
	const last = set.cycles.at(-1);
	return last && !last.finished ? last : undefined;
}

/** The next puzzle to solve in the open cycle, or null when there's no cycle running */
export function nextPuzzle(set: WoodSet): Puzzle | null {
	const cycle = openCycle(set);
	if (!cycle) return null;
	return set.puzzles.find((p) => !cycle.solves[p.id]) ?? null;
}

/** Starts the next cycle (the set's first, or one after a finished one) */
export function startCycle(set: WoodSet, now = Date.now()): WoodSet {
	if (openCycle(set)) return set;
	return { ...set, cycles: [...set.cycles, { started: now, solves: {} }] };
}

/** Records a puzzle in the open cycle, finishing the cycle after the last one */
export function recordSolve(set: WoodSet, puzzleId: string, solve: Solve, now = Date.now()) {
	const cycle = openCycle(set);
	if (!cycle) return set;
	const solves = { ...cycle.solves, [puzzleId]: solve };
	const done = set.puzzles.every((p) => solves[p.id]);
	const next: Cycle = { ...cycle, solves, ...(done && { finished: now }) };
	return { ...set, cycles: [...set.cycles.slice(0, -1), next] };
}

export interface CycleSummary {
	/** 1-based */
	number: number;
	done: number;
	right: number;
	/** Time spent solving (not the days between sittings) */
	ms: number;
	finished: boolean;
}

export function summarize(set: WoodSet): CycleSummary[] {
	return set.cycles.map((cycle, i) => {
		const solves = Object.values(cycle.solves);
		return {
			number: i + 1,
			done: solves.length,
			right: solves.filter((s) => s.right).length,
			ms: solves.reduce((sum, s) => sum + s.ms, 0),
			finished: Boolean(cycle.finished)
		};
	});
}

/** The method's aim: each cycle in about half the last one's time, down to a floor */
export function targetMs(previous: CycleSummary | undefined, size: number) {
	if (!previous?.finished) return undefined;
	// A couple of seconds a puzzle is about as fast as reading the board allows; and the aim is
	// never slower than the last cycle already was
	return Math.min(previous.ms, Math.max(Math.round(previous.ms / 2), size * 2000));
}

/** "4:05", or "1:02:30" past an hour */
export function clock(ms: number) {
	const total = Math.round(ms / 1000);
	const h = Math.floor(total / 3600);
	const m = Math.floor((total % 3600) / 60);
	const s = String(total % 60).padStart(2, '0');
	return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** Whether a saved value looks like a set (an old or damaged copy is dropped) */
export function isWoodSet(value: unknown): value is WoodSet {
	const v = value as WoodSet;
	return (
		Boolean(v) &&
		typeof v.id === 'string' &&
		Array.isArray(v.puzzles) &&
		v.puzzles.length > 0 &&
		Array.isArray(v.cycles)
	);
}
