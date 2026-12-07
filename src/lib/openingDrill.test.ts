import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { positionKey, type Book, type Line } from './openings';
import { bookMoves, familyBook, familyList, movesFrom, pickReply } from './openingDrill';

function makeBook(lines: [string, string[]][]): Book {
	const out: Line[] = lines.map(([family, moves], id) => ({
		id,
		eco: 'A00',
		name: `${family} ${id}`,
		family,
		variation: '',
		moves
	}));
	const byPosition = new Map<string, Line>();
	for (const line of out) {
		const chess = new Chess();
		for (const m of line.moves) chess.move(m);
		byPosition.set(positionKey(chess.fen()), line);
	}
	return { lines: out, byPosition };
}
const BOOK = makeBook([
	['Sicilian Defense', ['e4', 'c5', 'Nf3', 'd6']],
	['Sicilian Defense', ['e4', 'c5', 'Nf3', 'Nc6']],
	['French Defense', ['e4', 'e6', 'd4', 'd5']]
]);
const START = new Chess().fen();

describe('opening drill', () => {
	it('cuts the book to one family, keeping the same object', () => {
		const sicilian = familyBook(BOOK, 'Sicilian Defense');
		expect(sicilian.lines).toHaveLength(2);
		expect(familyBook(BOOK, 'Sicilian Defense')).toBe(sicilian);
		const chess = new Chess();
		chess.move('e4');
		expect(movesFrom(bookMoves(sicilian), chess.fen())).toEqual([['c5', 2]]);
		expect(movesFrom(bookMoves(BOOK), chess.fen())).toEqual([
			['c5', 2],
			['e6', 1]
		]);
	});
	it('picks replies by weight', () => {
		const options: [string, number][] = [
			['c5', 3],
			['e6', 1]
		];
		expect(pickReply(options, () => 0)).toBe('c5');
		expect(pickReply(options, () => 0.74)).toBe('c5');
		expect(pickReply(options, () => 0.76)).toBe('e6');
		expect(pickReply([], () => 0)).toBeNull();
	});
	it('lists families, biggest first', () => {
		expect(familyList(BOOK)[0]).toEqual({ name: 'Sicilian Defense', lines: 2 });
		expect(movesFrom(bookMoves(BOOK), START)[0][0]).toBe('e4');
	});
});
