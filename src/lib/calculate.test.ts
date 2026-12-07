import { describe, expect, it } from 'vitest';
import { gradeLine, parseLine } from './calculate';
import type { Puzzle } from './puzzles';

// White mates on the back rank: Re8# or Rd8#
const FEN = '6k1/5ppp/8/8/8/8/5PPP/3RR1K1 w - - 0 1';

describe('parseLine', () => {
	it('reads SAN with numbers and annotations, and stops being legal at a bad move', () => {
		const moves = parseLine(FEN, '1. Re8+! Rxe8?? e4');
		expect(moves.map((m) => m.san)).toEqual(['Re8#', null, null]);
	});
	it('accepts sloppy input', () => {
		expect(parseLine(FEN, 'd1d8')[0].san).toBe('Rd8#');
	});
});

describe('gradeLine', () => {
	// Black's rook on d8 guards the back rank. A made-up 3-ply line, to test partial lines
	const fen = '3r2k1/5ppp/8/8/8/8/5PPP/3RR1K1 w - - 0 1';
	const puzzle = { fen, solution: ['e1e8', 'd8e8', 'd1e1'] } as Puzzle;
	it('counts matching plies and finds where the line went wrong', () => {
		expect(gradeLine(puzzle, parseLine(fen, 'Re8+ Rxe8 Rd2'))).toEqual({
			matched: 2,
			complete: false,
			wrongAt: 2
		});
		expect(gradeLine(puzzle, parseLine(fen, 'Re8+ Rxe8 Re1'))).toMatchObject({ complete: true });
	});
	it('takes a different mate as complete', () => {
		const mateIn1 = { fen: FEN, solution: ['e1e8'] } as Puzzle;
		expect(gradeLine(mateIn1, parseLine(FEN, 'Rd8'))).toMatchObject({ complete: true });
	});
});
