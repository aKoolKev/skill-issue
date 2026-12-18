import { describe, expect, it } from 'vitest';
import {
	clock,
	isWoodSet,
	newSet,
	nextPuzzle,
	recordSolve,
	startCycle,
	summarize,
	targetMs
} from './woodpecker';
import type { Puzzle } from './puzzles';

const puzzle = (id: string) => ({ id }) as Puzzle;
const set = () => newSet([puzzle('a'), puzzle('b')], 'fork', 'normal', 0, 's');

describe('cycles', () => {
	it('runs a cycle in order and finishes it after the last puzzle', () => {
		let s = startCycle(set(), 10);
		expect(nextPuzzle(s)?.id).toBe('a');
		s = recordSolve(s, 'a', { right: true, ms: 4000 }, 20);
		expect(nextPuzzle(s)?.id).toBe('b');
		s = recordSolve(s, 'b', { right: false, ms: 6000 }, 30);
		expect(nextPuzzle(s)).toBeNull();
		expect(s.cycles[0].finished).toBe(30);
		expect(summarize(s)).toEqual([{ number: 1, done: 2, right: 1, ms: 10_000, finished: true }]);
	});
	it('starts the next cycle only after one is finished', () => {
		let s = startCycle(set(), 0);
		expect(startCycle(s, 5).cycles).toHaveLength(1);
		s = recordSolve(recordSolve(s, 'a', { right: true, ms: 1 }), 'b', { right: true, ms: 1 });
		s = startCycle(s, 9);
		expect(s.cycles).toHaveLength(2);
		expect(nextPuzzle(s)?.id).toBe('a');
	});
	it('ignores a solve with no cycle running', () => {
		expect(recordSolve(set(), 'a', { right: true, ms: 1 })).toEqual(set());
	});
});

describe('targets and time', () => {
	it('aims for half the last finished cycle, not below two seconds a puzzle', () => {
		const done = { number: 1, done: 20, right: 15, ms: 600_000, finished: true };
		expect(targetMs(done, 20)).toBe(300_000);
		expect(targetMs({ ...done, ms: 50_000 }, 20)).toBe(40_000);
		expect(targetMs({ ...done, ms: 30_000 }, 20)).toBe(30_000);
		expect(targetMs({ ...done, finished: false }, 20)).toBeUndefined();
		expect(targetMs(undefined, 20)).toBeUndefined();
	});
	it('formats a clock', () => {
		expect(clock(65_000)).toBe('1:05');
		expect(clock(3_750_000)).toBe('1:02:30');
	});
	it('checks a saved set', () => {
		expect(isWoodSet(set())).toBe(true);
		expect(isWoodSet({ ...set(), puzzles: [] })).toBe(false);
		expect(isWoodSet(null)).toBe(false);
	});
});
