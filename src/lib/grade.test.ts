import { describe, expect, it } from 'vitest';
import type { Card } from './analysis';
import { GOOD_ENOUGH, isGoodEnough, quickVerdict } from './grade';

// White to move with two rooks: Ra8# and Rb8# both mate. The engine picked Ra8; the game had Kf1.
const card = {
	fen: '6k1/5ppp/8/8/8/8/8/RR4K1 w - - 0 1',
	bestUci: 'a1a8',
	playedUci: 'g1f1',
	before: 1
} as Card;

describe('isGoodEnough', () => {
	it('accepts a move within GOOD_ENOUGH of the best', () => {
		expect(isGoodEnough(0.8, 0.8)).toBe(true);
		expect(isGoodEnough(0.8, 0.8 - GOOD_ENOUGH)).toBe(true);
		expect(isGoodEnough(0.8, 0.9)).toBe(true);
	});

	it('rejects a move that gives away more', () => {
		expect(isGoodEnough(0.8, 0.7)).toBe(false);
	});
});

describe('quickVerdict', () => {
	it("knows the engine's move, ignoring the promotion piece", () => {
		expect(quickVerdict(card, 'a1a8')).toBe('best');
		expect(quickVerdict({ ...card, bestUci: 'a1a8q' }, 'a1a8')).toBe('best');
	});

	it('marks giving up, the game move and illegal moves wrong', () => {
		expect(quickVerdict(card, '')).toBe('wrong');
		expect(quickVerdict(card, 'g1f1')).toBe('wrong');
		expect(quickVerdict(card, 'a1h8')).toBe('wrong');
	});

	it('accepts another mate without asking the engine', () => {
		expect(quickVerdict(card, 'b1b8')).toBe('also-good');
	});

	it('hands any other move to the engine, with the position after it', () => {
		expect(quickVerdict(card, 'b1b2')).toEqual({ fen: '6k1/5ppp/8/8/8/8/1R6/R5K1 b - - 1 1' });
	});
});
