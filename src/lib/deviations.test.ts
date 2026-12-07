import { describe, expect, it } from 'vitest';
import type { Game } from './games';
import type { Book, Line } from './openings';
import { positionKey } from './openings';
import { Chess } from 'chess.js';
import { bookMoves, deviation, yourDeviations } from './deviations';

// A tiny book: the Italian and the Two Knights
function makeBook(lines: string[][]): Book {
	const out: Line[] = lines.map((moves, id) => ({
		id,
		eco: 'C50',
		name: `Line ${id}`,
		family: 'Italian Game',
		variation: 'Main line',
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
	['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'],
	['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6']
]);

const game = (moves: string[], over: Partial<Game> = {}): Game => ({
	id: moves.join(' '),
	endTime: 0,
	timeClass: 'blitz',
	color: 'white',
	result: 'loss',
	rating: 1500,
	opponent: { username: 'x', rating: 1500 },
	moves,
	...over
});

describe('bookMoves', () => {
	it('knows the book moves from each position', () => {
		const moves = bookMoves(BOOK);
		const chess = new Chess();
		for (const m of ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4']) chess.move(m);
		expect([...(moves.get(positionKey(chess.fen()))?.keys() ?? [])].sort()).toEqual(['Bc5', 'Nf6']);
	});
});

describe('deviation', () => {
	it('finds your first move out of book', () => {
		const found = deviation(BOOK, bookMoves(BOOK), game(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5']));
		expect(found).toMatchObject({ ply: 4, played: 'Bb5', book: ['Bc4'], byYou: true });
	});
	it('knows when the opponent left first', () => {
		const found = deviation(BOOK, bookMoves(BOOK), game(['e4', 'c5', 'Nf3']));
		expect(found).toMatchObject({ ply: 1, played: 'c5', byYou: false });
	});
	it('is null when the game plays a whole line', () => {
		expect(
			deviation(BOOK, bookMoves(BOOK), game(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'c3']))
		).toBeNull();
	});
});

describe('yourDeviations', () => {
	it('groups your deviations, the costliest first', () => {
		const groups = yourDeviations(BOOK, [
			game(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'], { id: 'a', result: 'loss' }),
			game(['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'], { id: 'b', result: 'loss' }),
			game(['e4', 'e5', 'Nc3'], { id: 'c', result: 'win' }),
			game(['e4', 'c5'], { id: 'd', result: 'loss' }) // the opponent left the book
		]);
		expect(groups.map((g) => [g.played, g.games.length])).toEqual([
			['Bb5', 2],
			['Nc3', 1]
		]);
		expect(groups[0].points).toBeCloseTo(-1);
	});
});
