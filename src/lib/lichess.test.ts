import { describe, expect, it } from 'vitest';
import { toGame, type LichessGame } from './lichess';

const raw = (over: Partial<LichessGame> = {}): LichessGame => ({
	id: 'abc123',
	variant: 'standard',
	speed: 'blitz',
	createdAt: 1,
	lastMoveAt: 2,
	status: 'mate',
	winner: 'black',
	moves: 'e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7#',
	players: {
		white: { user: { name: 'Thibault' }, rating: 1700 },
		black: { user: { name: 'someone' }, rating: 1650 }
	},
	...over
});

describe('Lichess games', () => {
	it('maps a game to the player’s side', () => {
		expect(toGame(raw(), 'thibault')).toEqual({
			id: 'https://lichess.org/abc123',
			endTime: 2,
			timeClass: 'blitz',
			color: 'white',
			result: 'loss',
			rating: 1700,
			opponent: { username: 'someone', rating: 1650 },
			moves: ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#'],
			ending: 'mate',
			clock: null
		});
		expect(toGame(raw(), 'someone')?.result).toBe('win');
	});

	it('keeps the clock times when Lichess sends them', () => {
		const clocks = [17998, 17900, 17500, 17000, 16000, 15500, 15000];
		const game = toGame(raw({ clocks, clock: { initial: 180, increment: 2 } }), 'thibault');
		expect(game?.clock).toEqual({
			base: 180,
			increment: 2,
			left: [179.98, 179, 175, 170, 160, 155, 150]
		});
		// A count that doesn't match the moves is left out
		expect(
			toGame(raw({ clocks: [1, 2], clock: { initial: 180, increment: 0 } }), 'thibault')?.clock
		).toBeNull();
	});

	it('maps speeds and draws', () => {
		expect(toGame(raw({ speed: 'correspondence' }), 'thibault')?.timeClass).toBe('daily');
		expect(toGame(raw({ speed: 'ultraBullet' }), 'thibault')?.timeClass).toBe('bullet');
		expect(toGame(raw({ winner: undefined, status: 'stalemate' }), 'thibault')?.result).toBe(
			'draw'
		);
	});

	it('names a computer opponent', () => {
		const vsAi = raw({
			players: { white: { user: { name: 'thibault' }, rating: 1700 }, black: { aiLevel: 3 } }
		});
		expect(toGame(vsAi, 'thibault')?.opponent.username).toBe('Stockfish level 3');
	});

	it('skips variants, custom starts and aborted games', () => {
		expect(toGame(raw({ variant: 'chess960' }), 'thibault')).toBeNull();
		expect(toGame(raw({ initialFen: '8/8/8/8/8/8/8/8 w - - 0 1' }), 'thibault')).toBeNull();
		expect(toGame(raw({ status: 'aborted' }), 'thibault')).toBeNull();
		expect(toGame(raw({ status: 'outoftime' }), 'thibault')?.ending).toBe('time');
		expect(toGame(raw({ winner: undefined, status: 'draw' }), 'thibault')?.ending).toBe('agreed');
	});
});
