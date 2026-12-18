import { describe, expect, it } from 'vitest';
import {
	fenAt,
	isFirstMove,
	isSolverMove,
	numberedLine,
	parsePuzzle,
	solutionSteps
} from './puzzles';

// Scholar's mate: after 3... Nf6?? White mates with Qxf7#
const RAW = {
	game: { pgn: 'e4 e5 Qh5 Nc6 Bc4 Nf6' },
	puzzle: { id: 'x', rating: 900, themes: ['mateIn1'], solution: ['h5f7'], initialPly: 5 }
};

describe('parsePuzzle', () => {
	it('replays the game to the puzzle position, with the losing move', () => {
		const p = parsePuzzle(RAW)!;
		expect(p.lastSan).toBe('Nf6');
		expect(p.lastMove).toBe('g8f6');
		expect(p.solver).toBe('white');
		expect(p.solutionSan).toEqual(['Qxf7#']);
	});
	it('rejects a solution that does not fit', () => {
		expect(parsePuzzle({ ...RAW, puzzle: { ...RAW.puzzle, solution: ['a1a8'] } })).toBeNull();
	});
});

describe('isFirstMove', () => {
	it('takes the solution or any mate in one', () => {
		const p = parsePuzzle(RAW)!;
		expect(isFirstMove(p, 'h5f7')).toBe(true);
		expect(isFirstMove(p, 'h5h7')).toBe(false);
	});
});

describe('lines', () => {
	it('steps through the solution and numbers moves', () => {
		const p = parsePuzzle(RAW)!;
		expect(solutionSteps(p)[0]).toMatchObject({ san: 'Qxf7#', solver: true });
		expect(numberedLine(p.fen, ['Qxf7#'])).toBe('4. Qxf7#');
		expect(numberedLine('8/8/8/8/8/8/8/k6K b - - 0 12', ['Ka2', 'Kg1', 'Ka3'])).toBe(
			'12... Ka2 13. Kg1 Ka3'
		);
	});
});

describe('isSolverMove', () => {
	// A fork line: White to move, Nc7+ forks king and rook, the king steps aside, Nxa8
	const LINE = {
		...parsePuzzle(RAW)!,
		fen: 'r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1',
		solution: ['d5c7', 'e8d7', 'c7a8'],
		solutionSan: ['Nc7+', 'Kd7', 'Nxa8']
	};
	it('checks each of the solver’s moves along the line', () => {
		expect(isSolverMove(LINE, 0, 'd5c7')).toBe(true);
		expect(isSolverMove(LINE, 0, 'd5e7')).toBe(false);
		expect(isSolverMove(LINE, 2, 'c7a8')).toBe(true);
		expect(fenAt(LINE, 2).startsWith('r7/2Nk4')).toBe(true);
	});
});
