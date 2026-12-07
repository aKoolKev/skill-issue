import { describe, expect, it } from 'vitest';
import { walkLine } from './refute';

// The Scholar's mate setup, Black to move: 3...Nf6?? allows Qxf7#.
const FEN = 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3';

describe('walkLine', () => {
	it('plays the move tried, then the punishment', () => {
		const steps = walkLine(FEN, 'g8f6', ['Qxf7#']);
		expect(steps.map((s) => s.san)).toEqual(['Nf6', 'Qxf7#']);
		expect(steps.map((s) => s.by)).toEqual(['you', 'them']);
		expect(steps[1].lastMove).toEqual(['h5', 'f7']);
		expect(steps.map((s) => s.number)).toEqual(['3...', '4.']);
	});

	it('stops at a move that does not fit', () => {
		expect(walkLine(FEN, 'g8f6', ['Qxf7#', 'Ke7']).map((s) => s.san)).toEqual(['Nf6', 'Qxf7#']);
		expect(walkLine(FEN, 'g8f6', ['Nonsense', 'Qxf7#']).map((s) => s.san)).toEqual(['Nf6']);
	});

	it('is empty for an illegal first move', () => {
		expect(walkLine(FEN, 'a1a8', ['Qxf7#'])).toEqual([]);
	});
});
