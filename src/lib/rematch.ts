// Rematch Past You: replay a game you lost from the position before your first big blunder,
// against Stockfish set near that opponent's rating. After 10 of your moves (or once it's clearly
// decided) a full-strength engine compares your winning chances with Past You's at the same point
// of the real game. Clearly better and you win; otherwise Past You does.
import { Chess } from 'chess.js';
import type { Card } from './analysis';
import type { Game } from './games';

/** Moves played in a rematch, both sides: 10 of yours */
export const PLIES = 20;
/** Winning chances this far from even mean it's decided */
export const DECIDED = 0.9;
/** How much better than Past You counts as beating them */
export const MARGIN = 0.1;

export interface Rematch {
	game: Game;
	/** The first big blunder: the rematch starts from its position */
	card: Card;
}

export interface RematchResult {
	gameId: string;
	/** When it was played, ms */
	at: number;
	won: boolean;
	/** Winning chances at the end, yours this time and Past You's at the same point */
	mine: number;
	past: number;
}

/** Lost games that have a blunder card, each from its first blunder, newest game first */
export function rematches(cards: Card[], games: Game[]): Rematch[] {
	const first = new Map<string, Card>();
	for (const card of cards) {
		if (card.kind === 'missed-win') continue;
		const seen = first.get(card.gameId);
		if (!seen || card.ply < seen.ply) first.set(card.gameId, card);
	}
	return games
		.filter((game) => game.result === 'loss' && first.has(game.id))
		.map((game) => ({ game, card: first.get(game.id)! }))
		.sort((a, b) => b.game.endTime - a.game.endTime);
}

/**
 * Stockfish options for a rating: its Elo limit where it goes that low (1320 and up), otherwise
 * its lowest Elo with a skill level and a shallow search, so it still plays like a person.
 */
export function strength(rating: number): {
	options: Record<string, string | number | boolean>;
	depth: number;
} {
	if (rating >= 1320) {
		return {
			options: { UCI_LimitStrength: true, UCI_Elo: Math.min(Math.round(rating), 3190) },
			depth: 12
		};
	}
	const skill = Math.max(0, Math.min(5, Math.round((rating - 600) / 150)));
	return { options: { UCI_LimitStrength: false, 'Skill Level': skill }, depth: 2 + skill };
}

export const isDecided = (chance: number) => chance >= DECIDED || chance <= 1 - DECIDED;

/**
 * The real game `plies` moves after the blunder position: its FEN and the moves that led there.
 * fen is null when the game ended sooner (Past You had lost by then).
 */
export function pastPosition(game: Game, card: Card, plies: number) {
	const chess = new Chess();
	const moves = game.moves.slice(0, card.ply + plies);
	try {
		for (const san of moves) chess.move(san);
	} catch {
		return { fen: null, moves: game.moves.slice(card.ply, card.ply + plies) };
	}
	const ended = game.moves.length < card.ply + plies && !chess.isDraw();
	return { fen: ended ? null : chess.fen(), moves: game.moves.slice(card.ply, card.ply + plies) };
}

/** Winning chances for `color` from an engine result for the side to move in `fen` */
export function chanceFor(color: 'white' | 'black', fen: string, sideToMove: number) {
	const turn = fen.split(' ')[1] === 'w' ? 'white' : 'black';
	return turn === color ? sideToMove : 1 - sideToMove;
}

export const beatPastYou = (mine: number, past: number) => mine >= past + MARGIN;

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** This week's score: rematches won and lost in the last 7 days */
export function weekScore(results: RematchResult[], now = Date.now()) {
	const recent = results.filter((r) => now - r.at < WEEK);
	const you = recent.filter((r) => r.won).length;
	return { you, past: recent.length - you };
}

/** How many results to keep */
export const KEEP = 200;

/** Two copies (this device and the account): every result once, newest first */
export function mergeRematches(a: RematchResult[] | undefined, b: RematchResult[] | undefined) {
	if (!a || !b) return a ?? b;
	const all = new Map<string, RematchResult>();
	for (const r of [...a, ...b]) all.set(`${r.gameId}@${r.at}`, r);
	return [...all.values()].sort((x, y) => y.at - x.at).slice(0, KEEP);
}

/** Moves from ply `from`, numbered the usual way: "3... Bxa3 4. h3 Bxb2" */
export function moveText(moves: string[], from: number) {
	return moves
		.map((san, i) => {
			const ply = from + i;
			const number = Math.floor(ply / 2) + 1;
			if (ply % 2 === 0) return `${number}. ${san}`;
			return i === 0 ? `${number}... ${san}` : san;
		})
		.join(' ');
}
