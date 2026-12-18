// The eval bar ($lib/components/EvalBar.svelte): Stockfish's score for a position, turned to
// White's point of view, as how much of the bar is White's and a short label like "+1.3" or
// "M3". The fill uses Lichess's win-chance curve ($lib/engine.ts winChance), so a big lead
// fills most of the bar without slamming it shut.
import { winChance, type Score } from './engine';

/** The score from White's side (the engine gives it from the side to move's) */
export function forWhite(score: Score, fen: string): Score {
	const black = fen.split(' ')[1] === 'b';
	if (!black) return score;
	return score.mate !== undefined ? { mate: -score.mate } : { cp: -(score.cp ?? 0) };
}

/** How much of the bar is White's, 0 to 1 */
export const whiteShare = (white: Score) => winChance(white);

/** "+1.3", "−0.4", "0.0", "M3" (White mates), "−M2" (Black mates) */
export function evalLabel(white: Score): string {
	if (white.mate !== undefined) return `${white.mate < 0 ? '−' : ''}M${Math.abs(white.mate)}`;
	const pawns = (white.cp ?? 0) / 100;
	if (Math.abs(pawns) < 0.05) return '0.0';
	return `${pawns > 0 ? '+' : '−'}${Math.abs(pawns).toFixed(1)}`;
}

/** Words for a screen reader: "White is better by 1.3 pawns" */
export function evalWords(white: Score): string {
	if (white.mate !== undefined) {
		const side = white.mate > 0 ? 'White' : 'Black';
		return `${side} mates in ${Math.abs(white.mate)}`;
	}
	const pawns = (white.cp ?? 0) / 100;
	if (Math.abs(pawns) < 0.3) return 'About level';
	return `${pawns > 0 ? 'White' : 'Black'} is better by ${Math.abs(pawns).toFixed(1)} pawns`;
}
