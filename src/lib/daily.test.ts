import { describe, expect, it } from 'vitest';
import type { Card } from './analysis';
import { buildSession, currentStreak, dayKey, doneToday, extendStreak, lineKey } from './daily';
import type { Color, Game } from './games';
import type { Family, Line } from './openings';

// Local dates, the way the streak counts days
const day = (d: number) => new Date(2026, 2, d, 12);

describe('streaks', () => {
	it('starts, grows on the next day, and restarts after a gap', () => {
		const first = extendStreak(undefined, day(10));
		expect(first).toEqual({ last: '2026-03-10', count: 1 });
		const second = extendStreak(first, day(11));
		expect(second).toEqual({ last: '2026-03-11', count: 2 });
		expect(extendStreak(second, day(11))).toBe(second); // twice in a day counts once
		expect(extendStreak(second, day(13))).toEqual({ last: '2026-03-13', count: 1 });
	});

	it('crosses a month end', () => {
		const end = { last: dayKey(new Date(2026, 2, 31, 12)), count: 4 };
		expect(extendStreak(end, new Date(2026, 3, 1, 12)).count).toBe(5);
	});

	it('stays alive until the day after, then shows 0', () => {
		const streak = { last: '2026-03-10', count: 3 };
		expect(currentStreak(streak, day(10))).toBe(3);
		expect(currentStreak(streak, day(11))).toBe(3);
		expect(currentStreak(streak, day(12))).toBe(0);
		expect(currentStreak(undefined, day(12))).toBe(0);
		expect(doneToday(streak, day(10))).toBe(true);
		expect(doneToday(streak, day(11))).toBe(false);
	});
});

describe('buildSession', () => {
	const line = (id: number): Line => ({
		id,
		eco: 'C50',
		name: `Line ${id}`,
		family: 'Italian Game',
		variation: `${id}`,
		moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4']
	});
	const game = (result: Game['result']) =>
		({ result, rating: 1500, opponent: { username: 'x', rating: 1500 } }) as Game;
	const family = (color: Color, games: { line: Line; game: Game }[]) =>
		({ name: 'Italian Game', color, slug: 'italian-game', games }) as unknown as Family;
	const cards = Array.from({ length: 6 }, (_, i) => ({ id: `c${i}`, endTime: i }) as Card);

	it('mixes the costliest lines in among the cards', () => {
		const openings = [
			family('white', [
				{ line: line(1), game: game('loss') },
				{ line: line(1), game: game('loss') },
				{ line: line(2), game: game('win') },
				{ line: line(3), game: game('draw') }
			])
		];
		const steps = buildSession(cards, {}, openings, {});
		expect(steps.map((s) => (s.kind === 'card' ? 'card' : `line${s.line.id}`))).toEqual([
			'card',
			'card',
			'line1',
			'card',
			'card',
			'line3',
			'card',
			'card'
		]);
	});

	it('skips lines practiced recently and lines too short to drill', () => {
		const short = { ...line(4), moves: ['e4', 'e5'] };
		const openings = [
			family('black', [
				{ line: line(1), game: game('loss') },
				{ line: short, game: game('loss') }
			])
		];
		const practiced = {
			[lineKey('black', 1)]: { box: 2, due: Date.now() + 60_000, seen: 2, right: 2 }
		};
		expect(buildSession([], {}, openings, practiced)).toEqual([]);
	});
});
