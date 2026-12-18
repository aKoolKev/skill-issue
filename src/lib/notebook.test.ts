import { describe, expect, it } from 'vitest';
import {
	START_FEN,
	importText,
	mergeStudies,
	moveNumber,
	newStudy,
	noteAt,
	playAt,
	positionProblem,
	positions,
	setupFen,
	studyPgn,
	tombstone,
	withNote
} from './notebook';

const study = (moves: string[] = []) => {
	let s = newStudy(1, 'a');
	for (const [i, uci] of moves.entries()) s = playAt(s, i, uci)!.study;
	return s;
};

describe('setupFen', () => {
	it('allows castling where king and rook are home', () => {
		expect(setupFen('r3k3/8/8/8/8/8/8/4K2R', 'black')).toBe('r3k3/8/8/8/8/8/8/4K2R b Kq - 0 1');
	});
	it('gives no castling when nothing is home', () => {
		expect(setupFen('8/8/8/3k4/8/8/8/K7', 'white')).toBe('8/8/8/3k4/8/8/8/K7 w - - 0 1');
	});
});

describe('positionProblem', () => {
	it('accepts the start and a bare-kings ending', () => {
		expect(positionProblem(START_FEN)).toBeNull();
		expect(positionProblem('8/8/8/3k4/8/8/8/K7 w - - 0 1')).toBeNull();
	});
	it('needs one king each', () => {
		expect(positionProblem('8/8/8/8/8/8/8/K7 w - - 0 1')).toMatch(/king/);
	});
	it('rejects pawns on the back ranks', () => {
		expect(positionProblem('P3k3/8/8/8/8/8/8/4K3 w - - 0 1')).toMatch(/Pawns/);
	});
	it('rejects the side not to move being in check', () => {
		expect(positionProblem('4k3/8/8/8/8/8/8/R3K3 w - - 0 1')).toBeNull();
		expect(positionProblem('4k3/8/8/8/8/8/8/4R1K1 w - - 0 1')).toMatch(/Black is in check/);
	});
});

describe('playing and notes', () => {
	it('records moves and the positions after them', () => {
		const s = study(['e2e4', 'e7e5']);
		expect(s.moves.map((m) => m.san)).toEqual(['e4', 'e5']);
		expect(positions(s)).toHaveLength(3);
		expect(positions(s)[2].lastMove).toEqual(['e7', 'e5']);
	});
	it('moves along when the same move is played again', () => {
		const s = withNote(study(['e2e4', 'e7e5']), 2, 'keep me');
		const { study: next, dropped } = playAt(s, 0, 'e2e4')!;
		expect(next).toBe(s);
		expect(dropped).toEqual([]);
		expect(noteAt(next, 2)).toBe('keep me');
	});
	it('replaces the rest of the line with a different move', () => {
		const { study: next, dropped } = playAt(study(['e2e4', 'e7e5']), 0, 'd2d4')!;
		expect(next.moves.map((m) => m.san)).toEqual(['d4']);
		expect(dropped.map((m) => m.san)).toEqual(['e4', 'e5']);
	});
	it('refuses an illegal move', () => {
		expect(playAt(study(), 0, 'e2e5')).toBeNull();
	});
	it('notes the start and each move', () => {
		const s = withNote(withNote(study(['e2e4']), 0, 'start'), 1, 'after e4');
		expect([noteAt(s, 0), noteAt(s, 1)]).toEqual(['start', 'after e4']);
	});
	it('numbers moves from a set-up position', () => {
		expect(moveNumber('8/8/8/3k4/8/8/8/K7 b - - 0 12', 0)).toEqual({ number: 12, white: false });
		expect(moveNumber(START_FEN, 2)).toEqual({ number: 2, white: true });
	});
});

describe('PGN in and out', () => {
	it('keeps the notes as comments', () => {
		const s = withNote(withNote(study(['e2e4', 'e7e5']), 0, 'Open game'), 1, 'Centre');
		const back = importText(studyPgn(s))!;
		expect(back.startNote).toBe('Open game');
		expect(back.moves.map((m) => [m.san, m.note])).toEqual([
			['e4', 'Centre'],
			['e5', '']
		]);
	});
	it('reads a FEN', () => {
		expect(importText('8/8/8/3k4/8/8/8/K7 w - - 0 1')?.start).toBe('8/8/8/3k4/8/8/8/K7 w - - 0 1');
	});
	it('turns away junk', () => {
		expect(importText('hello')).toBeNull();
	});
});

describe('mergeStudies', () => {
	it('keeps the copy changed last, deletions included', () => {
		const a = { ...newStudy(1, 'x'), title: 'old', updated: 5 };
		const b = { ...newStudy(1, 'x'), title: 'new', updated: 9 };
		const c = newStudy(3, 'y');
		expect(mergeStudies([a, c], [b]).map((s) => s.title)).toEqual(['new', '']);
		const gone = tombstone(b, 20);
		expect(mergeStudies([b], [gone])[0].deleted).toBe(true);
	});
});
