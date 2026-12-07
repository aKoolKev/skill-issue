// The calculation drill (src/routes/tools/calculate): see a whole forcing line in your head,
// type it, then compare it with the puzzle's. Parsing what was typed, and grading it.
import { Chess } from 'chess.js';
import { mates, type Puzzle } from './puzzles';

export interface TypedMove {
	text: string;
	/** The move in SAN when it's legal at that point of the line */
	san: string | null;
}

/** Move numbers ("12.", "12...") and annotations (+, #, !, ?) don't matter */
const clean = (token: string) => token.replace(/^\d+\.+/, '').replace(/[+#!?]+$/, '');

/** The typed line, move by move; parsing stops being legal at the first move that isn't */
export function parseLine(fen: string, text: string): TypedMove[] {
	const chess = new Chess(fen);
	const out: TypedMove[] = [];
	let legal = true;
	for (const raw of text.split(/[\s,]+/)) {
		const token = clean(raw.trim());
		if (!token) continue;
		let san: string | null = null;
		if (legal) {
			try {
				san = chess.move(token.replace(/^0-0-0$/, 'O-O-O').replace(/^0-0$/, 'O-O'), {
					strict: false
				}).san;
			} catch {
				legal = false;
			}
		}
		out.push({ text: raw.trim(), san });
	}
	return out;
}

export interface Graded {
	/** Plies of the typed line that match the puzzle's (a mate the puzzle didn't pick counts) */
	matched: number;
	/** Saw the whole line, or found a mate on the way */
	complete: boolean;
	/** The ply where the typed line left the puzzle's, if it did */
	wrongAt: number | null;
}

export function gradeLine(puzzle: Puzzle, typed: TypedMove[]): Graded {
	const chess = new Chess(puzzle.fen);
	let matched = 0;
	for (let i = 0; i < typed.length && i < puzzle.solution.length; i++) {
		const san = typed[i].san;
		if (!san) return { matched, complete: false, wrongAt: i };
		const fen = chess.fen();
		const move = chess.move(san);
		const uci = move.from + move.to + (move.promotion ?? '');
		const solver = i % 2 === 0;
		if (solver && uci !== puzzle.solution[i] && mates(fen, uci)) {
			return { matched: matched + 1, complete: true, wrongAt: null };
		}
		if (uci !== puzzle.solution[i]) return { matched, complete: false, wrongAt: i };
		matched += 1;
	}
	return {
		matched,
		complete: matched === puzzle.solution.length,
		wrongAt: typed.length > puzzle.solution.length ? puzzle.solution.length : null
	};
}

/** How many of the solver's own moves are in a line of `plies` (solver first) */
export const solverMoves = (plies: number) => Math.ceil(plies / 2);
