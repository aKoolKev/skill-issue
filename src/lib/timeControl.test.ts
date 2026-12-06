import { describe, expect, it } from 'vitest';
import type { Game } from './games';
import { countByTimeControl, inTimeControl, isTimeControl, mostPlayed } from './timeControl';

const games = (...classes: string[]) => classes.map((timeClass) => ({ timeClass }) as Game);

describe('time controls', () => {
	it('defaults to the most played one', () => {
		expect(mostPlayed(games('blitz', 'rapid', 'blitz', 'bullet'))).toBe('blitz');
		expect(mostPlayed([])).toBe('all');
	});

	it('filters, and all keeps everything', () => {
		const list = games('blitz', 'rapid', 'blitz');
		expect(inTimeControl(list, 'blitz')).toHaveLength(2);
		expect(inTimeControl(list, 'daily')).toHaveLength(0);
		expect(inTimeControl(list, 'all')).toBe(list);
	});

	it('counts games per time control', () => {
		expect(countByTimeControl(games('daily', 'daily', 'rapid'))).toEqual({ daily: 2, rapid: 1 });
	});

	it('only accepts known values from storage', () => {
		expect(isTimeControl('rapid')).toBe(true);
		expect(isTimeControl('all')).toBe(true);
		expect(isTimeControl('classical')).toBe(true);
		expect(isTimeControl('correspondence')).toBe(false);
		expect(isTimeControl(null)).toBe(false);
	});
});
