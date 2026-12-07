import { describe, expect, it } from 'vitest';
import type { Card } from './analysis';
import { clockFromPgn, type Game } from './games';
import { clockAdvice, clockStats, situation } from './clock';

function game(left: number[], over: Partial<Game> = {}): Game {
	return {
		id: 'g1',
		endTime: 0,
		timeClass: 'blitz',
		color: 'white',
		result: 'loss',
		rating: 1500,
		opponent: { username: 'x', rating: 1500 },
		moves: left.map(() => 'e4'),
		clock: { base: 180, increment: 0, left },
		...over
	};
}

describe('clockFromPgn', () => {
	it('reads chess.com clock times and the time control', () => {
		const pgn = '1. e4 {[%clk 0:02:59.9]} 1... e5 {[%clk 0:02:58]} 2. Nf3 {[%clk 0:02:50.5]} *';
		expect(clockFromPgn(pgn, '180+2', 3)).toEqual({
			base: 180,
			increment: 2,
			left: [179.9, 178, 170.5]
		});
	});
	it('is null for daily games or missing times', () => {
		expect(clockFromPgn('1. e4 {[%clk 0:02:59.9]}', '1/86400', 1)).toBeNull();
		expect(clockFromPgn('1. e4 e5', '180', 2)).toBeNull();
	});
});

describe('situation', () => {
	it('sorts moves into low, fast and calm', () => {
		// White's plies: 0, 2, ... ; times are seconds left after each ply
		const left = Array.from({ length: 40 }, (_, ply) => 170 - ply * 4);
		const g = game(left);
		expect(situation(g, 0)).toBe('calm'); // the opening
		expect(situation(g, 20)).toBe('calm'); // 8 s spent
		left[20] = left[18] - 1; // 1 s spent after the opening
		expect(situation(g, 20)).toBe('fast');
		left[36] = 5;
		expect(situation(g, 38)).toBe('low'); // 5 s on the clock before it
		expect(situation({ ...g, clock: null }, 4)).toBeNull();
	});
});

describe('clockStats and clockAdvice', () => {
	it('flags time trouble when blunders pile up there', () => {
		// 110 plies: White has plenty of time for the first 60, then is low
		const left = Array.from({ length: 110 }, (_, ply) => (ply < 60 ? 170 - ply : 8));
		const g = game(left);
		const card = (ply: number) => ({ gameId: 'g1', ply }) as Card;
		const stats = clockStats([g], new Set(['g1']), [card(30), card(62), card(70), card(80)]);
		expect(stats.games).toBe(1);
		expect(stats.moves.low + stats.moves.calm + stats.moves.fast).toBe(55);
		expect(stats.blunders.low).toBe(3);
		const advice = clockAdvice(stats);
		expect(advice[0]?.situation).toBe('low');
		expect(advice[0]?.times).toBeGreaterThan(1.5);
	});
	it('ignores games not checked yet', () => {
		expect(clockStats([game([170, 169])], new Set(), []).games).toBe(0);
	});
});
