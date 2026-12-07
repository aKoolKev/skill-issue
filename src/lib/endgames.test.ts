import { describe, expect, it } from 'vitest';
import { judge, type Position } from './endgames';
import { HOLD_MOVES } from './data/endgames';

const at = (p: Partial<Position>): Position => ({
	checkmate: false,
	draw: false,
	yourTurn: true,
	score: { cp: 0 },
	promoted: false,
	yourMoves: 1,
	...p
});

describe('judge', () => {
	it('wins by mating, fails a win that slips', () => {
		expect(judge('mate', at({ checkmate: true, yourTurn: false, score: null }))).toBe('success');
		expect(judge('mate', at({ score: { mate: 5 } }))).toBeNull();
		expect(judge('mate', at({ score: { cp: 40 } }))).toBe('failure');
		expect(judge('mate', at({ draw: true, score: null }))).toBe('failure');
	});
	it('counts a promotion only while still winning', () => {
		expect(judge('promote', at({ promoted: true, score: { cp: 900 } }))).toBe('success');
		expect(judge('promote', at({ promoted: true, score: { cp: 0 } }))).toBe('failure');
		expect(judge('promote', at({ score: { cp: 600 } }))).toBeNull();
	});
	it('holds a draw for long enough, or by a drawn ending', () => {
		expect(judge('draw', at({ score: { cp: -30 }, yourMoves: 3 }))).toBeNull();
		expect(judge('draw', at({ score: { cp: -30 }, yourMoves: HOLD_MOVES }))).toBe('success');
		expect(judge('draw', at({ draw: true, score: null }))).toBe('success');
		expect(judge('draw', at({ score: { cp: -900 } }))).toBe('failure');
		expect(judge('draw', at({ checkmate: true, yourTurn: true, score: null }))).toBe('failure');
	});
});
