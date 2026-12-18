import { describe, expect, it } from 'vitest';
import {
	addRound,
	byLine,
	bySquare,
	confusions,
	scoreSeries,
	summary,
	weakest,
	type VisionAttempt,
	type VisionLog
} from './visionStats';

const at = (target: string, answer: string, ms = 1000, side: 'white' | 'black' = 'white') =>
	({ at: 0, mode: 'find', side, target, answer, ms }) satisfies VisionAttempt;

const log: VisionLog = {
	attempts: [
		at('e4', 'e4', 800),
		at('e4', 'e4', 1200),
		at('g6', 'f6'),
		at('g6', 'f6'),
		at('g6', 'g6'),
		at('b2', 'b2'),
		at('a1', 'a1', 500, 'black')
	],
	rounds: [
		{ at: 1, mode: 'find', side: 'white', score: 12, misses: 2 },
		{ at: 2, mode: 'find', side: 'white', score: 15, misses: 1 },
		{ at: 3, mode: 'name', side: 'white', score: 9, misses: 0 }
	]
};
const f = { mode: 'find' as const, side: 'white' as const };

describe('vision stats', () => {
	it('tallies each square', () => {
		const sq = bySquare(log, f);
		expect(sq.e4).toEqual({ tries: 2, right: 2, avgMs: 1000 });
		expect(sq.g6.right).toBe(1);
		expect(sq.a1.tries).toBe(0); // that one was from Black's side
		expect(Object.keys(sq)).toHaveLength(64);
	});
	it('finds the weakest squares and the mix-ups', () => {
		expect(weakest(bySquare(log, f)).map((w) => w.square)).toEqual(['g6']);
		expect(confusions(log, f)).toEqual([{ target: 'g6', answer: 'f6', times: 2 }]);
	});
	it('tallies files and ranks', () => {
		const { files, ranks } = byLine(log, f);
		expect(files.find((x) => x.label === 'g')?.tries).toBe(3);
		expect(ranks.find((x) => x.label === '4')?.right).toBe(2);
	});
	it('sums it up per drill and side', () => {
		const s = summary(log, f);
		expect(s).toMatchObject({ rounds: 2, best: 15, answers: 6, seen: 3 });
		expect(s.accuracy).toBeCloseTo(4 / 6);
		expect(summary(log, { mode: 'all', side: 'white' }).rounds).toBe(3);
	});
	it('lists scores round by round', () => {
		expect(scoreSeries(log, f).map((r) => r.score)).toEqual([12, 15]);
	});
	it('keeps the log to its caps', () => {
		const big: VisionLog = { attempts: Array(4000).fill(at('a1', 'a1')), rounds: [] };
		const next = addRound(big, log.rounds[0], [at('h8', 'h8')]);
		expect(next.attempts).toHaveLength(4000);
		expect(next.attempts.at(-1)?.target).toBe('h8');
	});
});
