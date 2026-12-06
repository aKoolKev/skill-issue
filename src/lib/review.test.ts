import { describe, expect, it } from 'vitest';
import type { Card } from './analysis';
import { dueCount, grade, knownCount, session, TOP_BOX, type Progress } from './review';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const NOW = 1_800_000_000_000;
const card = (id: string, endTime = 0) => ({ id, endTime }) as Card;

describe('grade', () => {
	it('moves a right answer up a box and brings it back later each time', () => {
		const first = grade(undefined, true, NOW);
		expect(first).toEqual({ box: 0, due: NOW + 10 * MINUTE, seen: 1, right: 1 });
		const second = grade(first, true, NOW);
		expect(second).toMatchObject({ box: 1, due: NOW + DAY, seen: 2, right: 2 });
		expect(grade(second, true, NOW)).toMatchObject({ box: 2, due: NOW + 3 * DAY });
	});

	it('stops at the top box', () => {
		let progress = grade(undefined, true, NOW);
		for (let i = 0; i < 10; i++) progress = grade(progress, true, NOW);
		expect(progress.box).toBe(TOP_BOX);
		expect(progress.due).toBe(NOW + 30 * DAY);
	});

	it('sends a miss back to box 0', () => {
		const known = { box: 4, due: NOW, seen: 6, right: 6 };
		expect(grade(known, false, NOW)).toEqual({
			box: 0,
			due: NOW + 10 * MINUTE,
			seen: 7,
			right: 6
		});
	});
});

describe('session', () => {
	const progress: Progress = {
		late: { box: 1, due: NOW - 2 * DAY, seen: 1, right: 1 },
		later: { box: 1, due: NOW - DAY, seen: 1, right: 1 },
		future: { box: 3, due: NOW + DAY, seen: 3, right: 3 }
	};
	const cards = [card('new-old', 1), card('later'), card('future'), card('late'), card('new', 2)];

	it('puts the most overdue first, then new cards newest first, and skips ones not due', () => {
		expect(session(cards, progress, 20, NOW).map((c) => c.id)).toEqual([
			'late',
			'later',
			'new',
			'new-old'
		]);
	});

	it('stops at the size', () => {
		expect(session(cards, progress, 2, NOW).map((c) => c.id)).toEqual(['late', 'later']);
	});

	it('counts due and known cards', () => {
		expect(dueCount(cards, progress, NOW)).toBe(4);
		expect(knownCount(cards, progress)).toBe(0);
		expect(knownCount([card('k')], { k: { box: TOP_BOX - 1, due: 0, seen: 5, right: 5 } })).toBe(1);
	});
});
