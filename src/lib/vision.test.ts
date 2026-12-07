import { describe, expect, it } from 'vitest';
import { choicesFor, isLight, randomSquare } from './vision';

const SQUARE = /^[a-h][1-8]$/;

describe('vision', () => {
	it('picks real squares, never the one to avoid', () => {
		for (let i = 0; i < 200; i++) {
			const s = randomSquare(Math.random, 'e4');
			expect(s).toMatch(SQUARE);
			expect(s).not.toBe('e4');
		}
	});

	it('offers the square and three others, all different', () => {
		for (const square of ['a1', 'h8', 'e4', 'd5', 'a8']) {
			const choices = choicesFor(square);
			expect(choices).toHaveLength(4);
			expect(new Set(choices).size).toBe(4);
			expect(choices).toContain(square);
			for (const c of choices) expect(c).toMatch(SQUARE);
		}
	});

	it('knows light from dark', () => {
		expect(isLight('a1')).toBe(false);
		expect(isLight('h1')).toBe(true);
		expect(isLight('e4')).toBe(true);
		expect(isLight('d4')).toBe(false);
	});
});
