// Where you leave the opening book: the first move in a game that isn't in any named line, when
// it was yours to play (not your opponent's). Grouped by position and move, with how those games
// went, so the deviations that cost you points come first. Shown on the Openings page
// (OpeningDeviations.svelte).
import { Chess } from 'chess.js';
import { pointsVsExpected, type Color, type Game } from './games';
import { positionKey, type Book, type Line } from './openings';

/**
 * Every book position (key) and the book moves from it (SAN), each with how many named lines go
 * on that way: the main moves have the most, so they're listed first
 */
export type BookMoves = Map<string, Map<string, number>>;

const cache = new WeakMap<Book, BookMoves>();

/**
 * The book moves from every position along every named line. The lines share most of their
 * starts, so they're merged into a tree of moves first and each position is played out once.
 */
export function bookMoves(book: Book): BookMoves {
	const cached = cache.get(book);
	if (cached) return cached;
	interface Node {
		next: Map<string, Node>;
		/** Named lines through this move */
		lines: number;
	}
	const root: Node = { next: new Map(), lines: 0 };
	for (const line of book.lines) {
		let node = root;
		for (const san of line.moves) {
			let child = node.next.get(san);
			if (!child) node.next.set(san, (child = { next: new Map(), lines: 0 }));
			child.lines += 1;
			node = child;
		}
	}
	const out: BookMoves = new Map();
	const walk = (node: Node, chess: Chess) => {
		if (!node.next.size) return;
		const key = positionKey(chess.fen());
		let moves = out.get(key);
		if (!moves) out.set(key, (moves = new Map()));
		for (const [san, child] of node.next) {
			try {
				chess.move(san);
			} catch {
				continue;
			}
			moves.set(san, (moves.get(san) ?? 0) + child.lines);
			walk(child, chess);
			chess.undo();
		}
	};
	walk(root, new Chess());
	cache.set(book, out);
	return out;
}

export interface Deviation {
	/** Ply index of the move that left the book */
	ply: number;
	/** The position before it */
	fen: string;
	played: string;
	/** The book's moves there, the main ones first */
	book: string[];
	/** Who left the book */
	byYou: boolean;
	/** The deepest named line reached before it, if any */
	line: Line | null;
}

/** The first move of a game that leaves the book, or null if it never does (or never starts) */
export function deviation(
	book: Book,
	moves: BookMoves,
	game: Pick<Game, 'moves' | 'color'>
): Deviation | null {
	const chess = new Chess();
	let line: Line | null = null;
	for (let ply = 0; ply < game.moves.length; ply++) {
		const fen = chess.fen();
		const options = moves.get(positionKey(fen));
		// The end of every line through here: you played the book to its last move
		if (!options) return null;
		const san = game.moves[ply];
		if (!options.has(san)) {
			const yours = (ply % 2 === 0) === (game.color === 'white');
			const main = [...options].sort((a, b) => b[1] - a[1]).map(([move]) => move);
			return { ply, fen, played: san, book: main, byYou: yours, line };
		}
		try {
			chess.move(san);
		} catch {
			return null;
		}
		line = book.byPosition.get(positionKey(chess.fen())) ?? line;
	}
	return null;
}

export interface DeviationGroup {
	key: string;
	color: Color;
	ply: number;
	fen: string;
	played: string;
	book: string[];
	line: Line | null;
	games: Game[];
	/** Points scored minus points expected from the ratings, over these games */
	points: number;
}

/** Your own deviations, grouped by position and move: the costliest first, then the commonest */
export function yourDeviations(book: Book, games: Game[]): DeviationGroup[] {
	const moves = bookMoves(book);
	const groups = new Map<string, DeviationGroup>();
	for (const game of games) {
		const found = deviation(book, moves, game);
		if (!found?.byYou) continue;
		const key = `${positionKey(found.fen)}|${found.played}`;
		let group = groups.get(key);
		if (!group) {
			groups.set(
				key,
				(group = {
					key,
					color: game.color,
					ply: found.ply,
					fen: found.fen,
					played: found.played,
					book: found.book,
					line: found.line,
					games: [],
					points: 0
				})
			);
		}
		group.games.push(game);
	}
	for (const group of groups.values()) group.points = pointsVsExpected(group.games);
	return [...groups.values()].sort(
		(a, b) => a.points - b.points || b.games.length - a.games.length
	);
}
