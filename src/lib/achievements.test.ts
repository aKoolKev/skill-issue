import { describe, expect, it } from 'vitest';
import {
	ACHIEVEMENTS,
	fraction,
	mergeTrophies,
	newlyEarned,
	NO_TROPHIES,
	type Progress
} from './achievements';

const base: Progress = {
	...NO_TROPHIES.stats,
	level: 1,
	streak: 0,
	cardsLearned: 0,
	bossesDefeated: 0,
	bossesTotal: 0
};

describe('achievements', () => {
	it('earns the ones reached, once', () => {
		const p = { ...base, cardsRight: 1, bestCombo: 6 };
		expect(newlyEarned(p, {}).map((a) => a.id)).toEqual(['first-right', 'combo-5']);
		expect(newlyEarned(p, { 'first-right': 1 }).map((a) => a.id)).toEqual(['combo-5']);
	});

	it('needs every boss, and at least 3, for a clean sweep', () => {
		const sweep = ACHIEVEMENTS.find((a) => a.id === 'boss-all')!;
		expect(fraction(sweep, { ...base, bossesDefeated: 2, bossesTotal: 2 })).toBeCloseTo(2 / 3);
		expect(fraction(sweep, { ...base, bossesDefeated: 4, bossesTotal: 4 })).toBe(1);
	});

	it('has unique ids', () => {
		expect(new Set(ACHIEVEMENTS.map((a) => a.id)).size).toBe(ACHIEVEMENTS.length);
	});

	it('merges two copies: higher totals, every badge at its earliest date', () => {
		const a = { stats: { ...base, cardsRight: 9, bestCombo: 2 }, earned: { x: 5, y: 9 } };
		const b = { stats: { ...base, cardsRight: 4, bestCombo: 7 }, earned: { y: 3, z: 1 } };
		const merged = mergeTrophies(a, b)!;
		expect(merged.stats).toMatchObject({ cardsRight: 9, bestCombo: 7 });
		expect(merged.earned).toEqual({ x: 5, y: 3, z: 1 });
		expect(mergeTrophies(undefined, b)).toBe(b);
	});
});
