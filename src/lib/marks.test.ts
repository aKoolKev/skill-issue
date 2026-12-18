import { describe, expect, it } from 'vitest';
import { formatMark, marksFromPgn, marksToPgn, parseMark, toggleMark } from './marks';

describe('marks', () => {
	it('reads and writes arrows and circles in each color', () => {
		expect(parseMark('r:e2e4')).toEqual({ from: 'e2', to: 'e4', color: 'red' });
		expect(parseMark('d5')).toEqual({ from: 'd5', to: 'd5', color: 'green' });
		expect(formatMark({ from: 'c3', to: 'c3', color: 'yellow' })).toBe('y:c3');
	});
	it('draws, recolors and erases', () => {
		const one = toggleMark([], { from: 'e2', to: 'e4', color: 'green' });
		expect(one).toEqual(['e2e4']);
		expect(toggleMark(one, { from: 'e2', to: 'e4', color: 'red' })).toEqual(['r:e2e4']);
		expect(toggleMark(one, { from: 'e2', to: 'e4', color: 'green' })).toEqual([]);
	});
	it('goes into and out of PGN comments like Lichess', () => {
		const pgn = marksToPgn(['d5', 'r:e2e4', 'b:g1f3']);
		expect(pgn).toBe('[%csl Gd5][%cal Re2e4,Bg1f3]');
		expect(marksFromPgn(`${pgn} Hit the centre`)).toEqual({
			text: 'Hit the centre',
			marks: ['d5', 'r:e2e4', 'b:g1f3']
		});
	});
});
