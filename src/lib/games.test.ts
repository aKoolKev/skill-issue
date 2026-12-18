import { describe, expect, it } from 'vitest';
import type { RawGame } from './chesscom';
import {
	expectedScore,
	movesFromPgn,
	numbered,
	pointsVsExpected,
	signed,
	tally,
	toGame,
	type Game
} from './games';

// The shape chess.com sends: headers, a clock comment after every move, the result at the end
const PGN = `[Event "Live Chess"]
[Site "Chess.com"]
[White "alice"]
[Black "Bob"]
[Result "0-1"]

1. e4 {[%clk 0:02:59.9]} 1... e5 {[%clk 0:02:58.1]} 2. Bc4 {[%clk 0:02:57]} 2... Nc6
{[%clk 0:02:55]} 3. Qh5 {[%clk 0:02:54]} 3... Nf6 {[%clk 0:02:50]} 4. Qxf7# {[%clk 0:02:49]} 1-0`;

const raw = (over: Partial<RawGame> = {}): RawGame => ({
	url: 'https://www.chess.com/game/live/1',
	pgn: PGN,
	end_time: 1_700_000_000,
	time_class: 'blitz',
	rules: 'chess',
	white: { username: 'alice', rating: 1500, result: 'win' },
	black: { username: 'Bob', rating: 1600, result: 'checkmated' },
	...over
});

describe('movesFromPgn', () => {
	it('drops headers, clocks, move numbers and the result', () => {
		expect(movesFromPgn(PGN)).toEqual(['e4', 'e5', 'Bc4', 'Nc6', 'Qh5', 'Nf6', 'Qxf7#']);
	});

	it('handles numbers written without a space, variations and other results', () => {
		expect(movesFromPgn('1.d4 d5 (1... Nf6 2. c4) 2.c4 1/2-1/2')).toEqual(['d4', 'd5', 'c4']);
		expect(movesFromPgn('1. e4 *')).toEqual(['e4']);
	});
});

describe('toGame', () => {
	it('reads the game from either side, ignoring username case', () => {
		const asWhite = toGame(raw(), 'Alice');
		expect(asWhite).toMatchObject({
			id: 'https://www.chess.com/game/live/1',
			endTime: 1_700_000_000_000,
			color: 'white',
			result: 'win',
			rating: 1500,
			opponent: { username: 'Bob', rating: 1600 }
		});
		expect(asWhite?.moves).toHaveLength(7);
		expect(toGame(raw(), 'bob')).toMatchObject({ color: 'black', result: 'loss' });
	});

	it('counts draw codes as draws and other non-wins as losses', () => {
		for (const result of ['agreed', 'repetition', 'stalemate', 'insufficient', '50move']) {
			const game = raw({ white: { username: 'alice', rating: 1500, result } });
			expect(toGame(game, 'alice')?.result, result).toBe('draw');
		}
		for (const result of ['resigned', 'timeout', 'abandoned']) {
			const game = raw({ white: { username: 'alice', rating: 1500, result } });
			expect(toGame(game, 'alice')?.result, result).toBe('loss');
		}
	});

	it('keeps how the game ended, from the loser’s code when someone won', () => {
		const lost = raw({ white: { username: 'alice', rating: 1500, result: 'timeout' } });
		expect(toGame(lost, 'alice')?.ending).toBe('time');
		const won = raw({
			white: { username: 'alice', rating: 1500, result: 'win' },
			black: { username: 'bob', rating: 1500, result: 'resigned' }
		});
		expect(toGame(won, 'alice')?.ending).toBe('resign');
		const drawn = raw({ white: { username: 'alice', rating: 1500, result: 'repetition' } });
		expect(toGame(drawn, 'alice')?.ending).toBe('repetition');
	});

	it('skips variants, custom starts and games without moves', () => {
		expect(toGame(raw({ rules: 'chess960' }), 'alice')).toBeNull();
		expect(toGame(raw({ initial_setup: '8/8/8/8/8/8/8/K6k w - - 0 1' }), 'alice')).toBeNull();
		expect(toGame(raw({ pgn: '[Event "x"]\n\n1-0' }), 'alice')).toBeNull();
	});
});

describe('scores', () => {
	const game = (result: Game['result'], rating: number, opponent: number) =>
		({ result, rating, opponent: { username: 'x', rating: opponent } }) as Game;

	it('expects 50% against an equal rating and less against a stronger one', () => {
		expect(expectedScore(game('win', 1500, 1500))).toBeCloseTo(0.5);
		expect(expectedScore(game('win', 1500, 1900))).toBeCloseTo(0.091, 3);
	});

	it('adds up points over expectation', () => {
		expect(pointsVsExpected([game('win', 1500, 1500), game('loss', 1500, 1500)])).toBeCloseTo(0);
		expect(pointsVsExpected([game('draw', 1500, 1500)])).toBeCloseTo(0);
		expect(pointsVsExpected([game('loss', 1500, 1500)])).toBeCloseTo(-0.5);
	});

	it('tallies and formats', () => {
		expect(tally([game('win', 1, 1), game('win', 1, 1), game('draw', 1, 1)])).toEqual({
			win: 2,
			draw: 1,
			loss: 0
		});
		expect(signed(1.234)).toBe('+1.2');
		expect(signed(-3.45)).toBe('−3.5');
		expect(numbered(0, 'e4')).toBe('1. e4');
		expect(numbered(23, 'Nf6')).toBe('12... Nf6');
	});
});
