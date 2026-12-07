// The "Why it fails" walkthrough after a wrong answer on a blunder card (CardDrill): the move
// tried, then the opponent's punishment, one position per step for the board to show.
import { Chess } from 'chess.js';

export interface Step {
	fen: string;
	/** The move that led here, for the board's highlight */
	lastMove: [string, string];
	san: string;
	/** Whose move it was: 'you' for the move tried, 'them' or 'you' after */
	by: 'you' | 'them';
	/** The move number before it, like "12." for White or "12..." for Black's first; '' otherwise */
	number: string;
}

/**
 * The positions after `uci` (the move tried on `fen`) and each move of `line` (SAN) after it.
 * Stops at the first move that doesn't fit. Empty if `uci` itself isn't legal.
 */
export function walkLine(fen: string, uci: string, line: string[]): Step[] {
	const chess = new Chess(fen);
	const steps: Step[] = [];
	/** White's moves get their number, and so does the first move if it's Black's */
	const numberFor = (first: boolean) => {
		const [, turn, , , , full] = chess.fen().split(' ');
		if (turn === 'w') return `${full}.`;
		return first ? `${full}...` : '';
	};
	try {
		const number = numberFor(true);
		const first = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
		steps.push({
			fen: chess.fen(),
			lastMove: [first.from, first.to],
			san: first.san,
			by: 'you',
			number
		});
	} catch {
		return [];
	}
	line.forEach((san, i) => {
		if (steps.length !== i + 1) return;
		try {
			const number = numberFor(false);
			const move = chess.move(san);
			steps.push({
				fen: chess.fen(),
				lastMove: [move.from, move.to],
				san: move.san,
				by: i % 2 === 0 ? 'them' : 'you',
				number
			});
		} catch {
			// The line no longer fits: stop here
		}
	});
	return steps;
}
