// Judging a game in the endgame trainer (src/routes/tools/endgames): after each move, did you
// reach the goal, throw it away, or is it still going? Scores are from your side.
import type { Score } from './engine';
import { HOLD_MOVES, type EndgameGoal } from './data/endgames';

export type Outcome = 'success' | 'failure' | null;

/** Above this (in centipawns, for you) a win is still a win */
export const STILL_WINNING = 150;
/** Below this a draw has slipped into a loss */
export const LOSING = -250;
/** A promotion counts once the engine still says this much */
export const CLEARLY_WINNING = 300;

const value = (s: Score) =>
	s.mate !== undefined ? (s.mate > 0 ? 100_000 : s.mate < 0 ? -100_000 : 0) : (s.cp ?? 0);

export interface Position {
	checkmate: boolean;
	/** Stalemate, repetition, 50 moves or too little material */
	draw: boolean;
	/** Whose move it is now */
	yourTurn: boolean;
	/** The engine's score, for you; null when the game is over */
	score: Score | null;
	/** You just promoted */
	promoted: boolean;
	/** Moves you've made */
	yourMoves: number;
}

export function judge(goal: EndgameGoal, p: Position): Outcome {
	if (p.checkmate) return p.yourTurn ? 'failure' : goal === 'draw' ? 'success' : 'success';
	if (p.draw) return goal === 'draw' ? 'success' : 'failure';
	if (!p.score) return null;
	const v = value(p.score);
	if (goal === 'draw') {
		if (v <= LOSING) return 'failure';
		return p.yourMoves >= HOLD_MOVES ? 'success' : null;
	}
	if (v < STILL_WINNING) return 'failure';
	if (goal === 'promote' && p.promoted && v >= CLEARLY_WINNING) return 'success';
	return null;
}
