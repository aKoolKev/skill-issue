import { describe, expect, it } from 'vitest';
import type { Card } from './analysis';
import {
	mergeBlunders,
	mergeNotes,
	mergeProgress,
	mergeSince,
	mergeStreak,
	mergeXp
} from './merge';

const card = (id: string, endTime: number) => ({ id, endTime, ply: 0 }) as Card;
const progress = (seen: number, due: number) => ({ box: 1, due, seen, right: 0 });

describe('mergeBlunders', () => {
	it('keeps every card and every checked game, newest first', () => {
		const merged = mergeBlunders(
			{ cards: [card('a', 1), card('b', 2)], analyzed: { g1: 2 } },
			{ cards: [card('b', 2), card('c', 3)], analyzed: { g2: 1 } }
		);
		expect(merged?.cards.map((c) => c.id)).toEqual(['c', 'b', 'a']);
		expect(merged?.analyzed).toEqual({ g1: 2, g2: 1 });
	});

	it('takes the other copy when one is missing', () => {
		const only = { cards: [card('a', 1)], analyzed: {} };
		expect(mergeBlunders(undefined, only)).toBe(only);
		expect(mergeBlunders(only, undefined)).toBe(only);
	});
});

describe('mergeProgress', () => {
	it('keeps the copy answered more often, then the one due later', () => {
		const merged = mergeProgress(
			{ a: progress(3, 10), b: progress(1, 50), c: progress(2, 10) },
			{ a: progress(2, 99), b: progress(2, 5), c: progress(2, 20), d: progress(1, 1) }
		);
		expect(merged).toEqual({
			a: progress(3, 10),
			b: progress(2, 5),
			c: progress(2, 20),
			d: progress(1, 1)
		});
	});
});

describe('mergeStreak', () => {
	it('keeps the later day, then the longer streak', () => {
		expect(mergeStreak({ last: '2026-03-14', count: 9 }, { last: '2026-03-15', count: 1 })).toEqual(
			{ last: '2026-03-15', count: 1 }
		);
		expect(mergeStreak({ last: '2026-03-15', count: 2 }, { last: '2026-03-15', count: 4 })).toEqual(
			{ last: '2026-03-15', count: 4 }
		);
	});
});

describe('mergeSince', () => {
	it('keeps the earlier first visit', () => {
		expect(mergeSince(5, 3)).toBe(3);
		expect(mergeSince(undefined, 3)).toBe(3);
		expect(mergeSince(0, 3)).toBe(3);
	});
});

describe('mergeXp', () => {
	it('keeps the higher total', () => {
		expect(mergeXp(120, 300)).toBe(300);
		expect(mergeXp(undefined, 40)).toBe(40);
		expect(mergeXp(0, undefined)).toBe(0);
	});
});

describe('mergeNotes', () => {
	it('keeps the note edited last for each card, deletions included', () => {
		const merged = mergeNotes(
			{ a: { text: 'old', at: 1 }, b: { text: 'kept', at: 5 } },
			{ a: { text: 'new', at: 2 }, b: { text: '', at: 3 }, c: { text: 'only here', at: 1 } }
		);
		expect(merged).toEqual({
			a: { text: 'new', at: 2 },
			b: { text: 'kept', at: 5 },
			c: { text: 'only here', at: 1 }
		});
		expect(mergeNotes(undefined, { a: { text: '', at: 9 } })).toEqual({ a: { text: '', at: 9 } });
	});
});
