// The opening drill (src/routes/tools/openings): play your side of an opening while the other
// side answers from the book ($lib/openings.ts), picking replies at random, more often where
// there's more theory (more named lines go that way). Your moves are checked against the book.
import { bookMoves, type BookMoves } from './deviations';
import { positionKey, type Book, type Line } from './openings';

const subsets = new WeakMap<Book, Map<string, Book>>();

/** The book cut down to one family's lines (null: the whole book). Same object each time */
export function familyBook(book: Book, family: string | null): Book {
	if (!family) return book;
	let cache = subsets.get(book);
	if (!cache) subsets.set(book, (cache = new Map()));
	let sub = cache.get(family);
	if (!sub) {
		const lines = book.lines.filter((line) => line.family === family);
		const ids = new Set(lines.map((line) => line.id));
		const byPosition = new Map<string, Line>();
		for (const [key, line] of book.byPosition) if (ids.has(line.id)) byPosition.set(key, line);
		cache.set(family, (sub = { lines, byPosition }));
	}
	return sub;
}

/** The book moves from a position, most theory first */
export function movesFrom(moves: BookMoves, fen: string): [string, number][] {
	return [...(moves.get(positionKey(fen)) ?? [])].sort((a, b) => b[1] - a[1]);
}

/** A reply picked at random, weighted by how many lines go that way */
export function pickReply(options: [string, number][], random = Math.random): string | null {
	const total = options.reduce((sum, [, n]) => sum + n, 0);
	if (!total) return null;
	let at = random() * total;
	for (const [san, n] of options) {
		at -= n;
		if (at < 0) return san;
	}
	return options[options.length - 1][0];
}

/** Every family, with how many named lines it has, most first */
export function familyList(book: Book) {
	const counts = new Map<string, number>();
	for (const line of book.lines) counts.set(line.family, (counts.get(line.family) ?? 0) + 1);
	return [...counts].sort((a, b) => b[1] - a[1]).map(([name, lines]) => ({ name, lines }));
}

export { bookMoves };
