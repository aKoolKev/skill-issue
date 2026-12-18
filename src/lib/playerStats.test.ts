import { describe, expect, it } from 'vitest';
import type { Game } from './games';
import {
	afterLoss,
	bestWin,
	byStrength,
	endings,
	insights,
	ratingSeries,
	ratingSummary,
	record,
	streaks
} from './playerStats';

let n = 0;
const g = (over: Partial<Game>): Game => ({
	id: `g${n++}`,
	endTime: Date.UTC(2026, 0, 1, 12) + n * 60_000,
	timeClass: 'blitz',
	color: 'white',
	result: 'win',
	rating: 1500,
	opponent: { username: 'x', rating: 1500 },
	moves: Array(60).fill('e4'),
	ending: 'resign',
	...over
});

describe('player stats', () => {
	it('counts a record', () => {
		expect(record([g({}), g({ result: 'draw' }), g({ result: 'loss' }), g({})])).toEqual({
			games: 4,
			wins: 2,
			draws: 1,
			losses: 1,
			score: 0.625
		});
		expect(record([]).score).toBeNull();
	});
	it('follows the rating of one time class', () => {
		const games = [
			g({ rating: 1500 }),
			g({ rating: 1560 }),
			g({ rating: 1530, timeClass: 'rapid' }),
			g({ rating: 1540 })
		];
		const series = ratingSeries(games, 'blitz');
		expect(series.map((s) => s.rating)).toEqual([1500, 1560, 1540]);
		expect(ratingSummary(series)).toEqual({ now: 1540, start: 1500, change: 40, peak: 1560 });
	});
	it('splits by opponent strength and finds the best win', () => {
		const games = [
			g({ opponent: { username: 'a', rating: 1700 } }),
			g({ opponent: { username: 'b', rating: 1350 }, result: 'loss' }),
			g({ opponent: { username: 'c', rating: 1550 } })
		];
		const s = byStrength(games);
		expect([s.higher.games, s.similar.games, s.lower.games]).toEqual([1, 1, 1]);
		expect(bestWin(games)?.opponent.username).toBe('a');
	});
	it('counts endings and streaks', () => {
		const games = [
			g({ result: 'loss', ending: 'time' }),
			g({ result: 'loss', ending: 'time' }),
			g({}),
			g({}),
			g({})
		];
		expect(endings(games).loss).toEqual([{ ending: 'time', count: 2, share: 1 }]);
		expect(streaks(games)).toEqual({
			longestWins: 3,
			longestLosses: 2,
			current: { result: 'win', run: 3 }
		});
	});
	it('scores the games right after a loss in the same sitting', () => {
		const games = [g({ result: 'loss' }), g({ result: 'loss' }), g({ result: 'win' })];
		expect(afterLoss(games)).toMatchObject({ games: 2, losses: 1, wins: 1 });
	});
	it('says when time trouble costs games', () => {
		const games = [
			...Array.from({ length: 12 }, () => g({ result: 'win' })),
			...Array.from({ length: 8 }, () => g({ result: 'loss', ending: 'time' }))
		];
		expect(insights(games)[0]).toMatch(/losses are on time/);
		expect(insights(games.slice(0, 5))).toEqual([]);
	});
});
