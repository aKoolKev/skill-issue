import { describe, expect, it } from 'vitest';
import { cardPoints, levelOf, multiplier, NEW_RUN, POINTS, scoreAnswer } from './xp';

describe('cardPoints', () => {
	it('pays for right answers only, with bonuses for first tries and comebacks', () => {
		expect(cardPoints(undefined, false)).toBe(0);
		expect(cardPoints(undefined, true)).toBe(POINTS.card + POINTS.firstTry);
		expect(cardPoints({ box: 1, due: 0, seen: 2, right: 2 }, true)).toBe(POINTS.card);
		expect(cardPoints({ box: 0, due: 0, seen: 2, right: 1 }, true)).toBe(
			POINTS.card + POINTS.comeback
		);
	});
});

describe('combos', () => {
	it('raise the multiplier every 3 in a row, up to x5', () => {
		expect([0, 2, 3, 5, 6, 12, 30].map(multiplier)).toEqual([1, 1, 2, 2, 3, 5, 5]);
	});

	it('multiply right answers and reset on a miss', () => {
		let run = NEW_RUN;
		for (let i = 0; i < 4; i++) run = scoreAnswer(run, true, 10);
		expect(run).toEqual({ xp: 10 + 10 + 10 + 20, combo: 4, best: 4, last: 20 });
		run = scoreAnswer(run, false, 0);
		expect(run).toEqual({ xp: 50, combo: 0, best: 4, last: 0 });
		run = scoreAnswer(run, true, 25);
		expect(run).toMatchObject({ xp: 75, combo: 1, best: 4, last: 25 });
	});
});

describe('levelOf', () => {
	it('needs 100, then 150, then 200 XP per level', () => {
		expect(levelOf(0)).toEqual({ level: 1, into: 0, needed: 100 });
		expect(levelOf(99)).toEqual({ level: 1, into: 99, needed: 100 });
		expect(levelOf(100)).toEqual({ level: 2, into: 0, needed: 150 });
		expect(levelOf(260)).toEqual({ level: 3, into: 10, needed: 200 });
	});
});
