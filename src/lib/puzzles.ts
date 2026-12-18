// Puzzles from Lichess's public puzzle API (lichess.org/api/puzzle/next, no account needed), for
// the Tools drills: the threat spotter (src/routes/tools/threats) and the calculation drill
// (src/routes/tools/calculate). A puzzle's position comes right after the losing side's move;
// the other side (the solver) has a forcing line.
import { Chess } from 'chess.js';
import type { Color } from './games';
import { watchedFetch } from './services';

export type Difficulty = 'easier' | 'normal' | 'harder';
export const DIFFICULTIES: { value: Difficulty; label: string }[] = [
	{ value: 'easier', label: 'Easier' },
	{ value: 'normal', label: 'Normal' },
	{ value: 'harder', label: 'Harder' }
];

export interface Puzzle {
	id: string;
	rating: number;
	themes: string[];
	/** The position, solver to move */
	fen: string;
	/** The losing side's move that led here (UCI), and in SAN when the game could be replayed */
	lastMove: string;
	lastSan: string;
	solver: Color;
	/** The solution in UCI and SAN: solver's move, reply, solver's move... */
	solution: string[];
	solutionSan: string[];
}

interface RawPuzzle {
	game: { pgn: string };
	puzzle: {
		id: string;
		rating: number;
		themes: string[];
		solution: string[];
		fen?: string;
		lastMove?: string;
		initialPly: number;
	};
}

const toUci = (m: { from: string; to: string; promotion?: string }) =>
	m.from + m.to + (m.promotion ?? '');

/** Turns the API's answer into a Puzzle; null if its moves don't fit together */
export function parsePuzzle(raw: RawPuzzle): Puzzle | null {
	const chess = new Chess();
	let lastSan = '';
	let lastMove = raw.puzzle.lastMove ?? '';
	try {
		const moves = raw.game.pgn.split(/\s+/).filter(Boolean);
		for (const san of moves.slice(0, raw.puzzle.initialPly + 1)) {
			const move = chess.move(san);
			lastSan = move.san;
			lastMove = toUci(move);
		}
	} catch {
		if (!raw.puzzle.fen) return null;
		lastSan = '';
		chess.load(raw.puzzle.fen);
	}
	const fen = chess.fen();
	const solver: Color = chess.turn() === 'w' ? 'white' : 'black';
	const solutionSan: string[] = [];
	try {
		for (const uci of raw.puzzle.solution) {
			solutionSan.push(
				chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san
			);
		}
	} catch {
		return null;
	}
	if (!solutionSan.length) return null;
	return {
		id: raw.puzzle.id,
		rating: raw.puzzle.rating,
		themes: raw.puzzle.themes,
		fen,
		lastMove,
		lastSan,
		solver,
		solution: raw.puzzle.solution,
		solutionSan
	};
}

/**
 * The next puzzle. `angle` is a Lichess theme ('mix' for any; 'long' is 3 moves for the solver,
 * 'veryLong' 4 or more). Retries a puzzle that doesn't parse, and once after a 429.
 */
export async function nextPuzzle(
	options: { angle?: string; difficulty?: Difficulty; signal?: AbortSignal } = {}
): Promise<Puzzle> {
	const params = new URLSearchParams({
		angle: options.angle ?? 'mix',
		difficulty: options.difficulty ?? 'normal'
	});
	for (let attempt = 0; attempt < 4; attempt++) {
		const response = await watchedFetch(`https://lichess.org/api/puzzle/next?${params}`, {
			headers: { Accept: 'application/json' },
			signal: options.signal
		});
		if (response.status === 429) {
			await new Promise((r) => setTimeout(r, 60_000 / 4));
			continue;
		}
		if (!response.ok) throw new Error(`Lichess answered ${response.status}`);
		const puzzle = parsePuzzle(await response.json());
		if (puzzle) return puzzle;
	}
	throw new Error('No puzzle came back from Lichess');
}

/**
 * A set of puzzles at once (Lichess's batch endpoint, no account needed), for the Woodpecker
 * drill. Ones that don't parse are dropped; the same puzzle never comes twice.
 */
export async function puzzleBatch(options: {
	angle?: string;
	difficulty?: Difficulty;
	nb: number;
	signal?: AbortSignal;
}): Promise<Puzzle[]> {
	const params = new URLSearchParams({
		nb: String(options.nb),
		difficulty: options.difficulty ?? 'normal'
	});
	const angle = encodeURIComponent(options.angle ?? 'mix');
	const response = await watchedFetch(`https://lichess.org/api/puzzle/batch/${angle}?${params}`, {
		headers: { Accept: 'application/json' },
		signal: options.signal
	});
	if (response.status === 429) throw new Error('Lichess is busy: try again in a minute');
	if (!response.ok) throw new Error(`Lichess answered ${response.status}`);
	const body = (await response.json()) as { puzzles?: RawPuzzle[] };
	const seen = new Set<string>();
	const out: Puzzle[] = [];
	for (const raw of body.puzzles ?? []) {
		const puzzle = parsePuzzle(raw);
		if (puzzle && !seen.has(puzzle.id)) {
			seen.add(puzzle.id);
			out.push(puzzle);
		}
	}
	if (!out.length) throw new Error('No puzzles came back from Lichess');
	return out;
}

/** The position before the solution's move at `ply` (0 = the puzzle's own position) */
export function fenAt(puzzle: Puzzle, ply: number) {
	const chess = new Chess(puzzle.fen);
	for (const uci of puzzle.solution.slice(0, ply)) {
		chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
	}
	return chess.fen();
}

/** Whether the solver's move at `ply` is right: the puzzle's, or any mate in one there */
export function isSolverMove(puzzle: Puzzle, ply: number, uci: string) {
	return uci === puzzle.solution[ply] || mates(fenAt(puzzle, ply), uci);
}

/** Whether a move (UCI) from `fen` gives checkmate */
export function mates(fen: string, uci: string) {
	try {
		const chess = new Chess(fen);
		chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
		return chess.isCheckmate();
	} catch {
		return false;
	}
}

/** The solver's first move: the puzzle's, or any other mate in one */
export function isFirstMove(puzzle: Puzzle, uci: string) {
	return uci === puzzle.solution[0] || mates(puzzle.fen, uci);
}

/** The positions along the solution, for stepping through it on a board */
export function solutionSteps(puzzle: Puzzle) {
	const chess = new Chess(puzzle.fen);
	return puzzle.solution.map((uci, i) => {
		const move = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
		return {
			fen: chess.fen(),
			lastMove: [move.from, move.to] as [string, string],
			san: move.san,
			/** The solver's moves are even */
			solver: i % 2 === 0
		};
	});
}

/** "12. Qxf7+ Kxf7 13. Ng5+" for a line of SAN moves from `fen` */
export function numberedLine(fen: string, sans: string[]) {
	const [, turn, , , , full] = fen.split(' ');
	let number = Number(full) || 1;
	let white = turn === 'w';
	return sans
		.map((san, i) => {
			let text = san;
			if (white) text = `${number}. ${san}`;
			else if (i === 0) text = `${number}... ${san}`;
			if (!white) number += 1;
			white = !white;
			return text;
		})
		.join(' ');
}
