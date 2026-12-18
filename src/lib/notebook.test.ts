import { describe, expect, it } from 'vitest';
import {
	START_FEN,
	importText,
	isDue,
	mergeStudies,
	nextReview,
	reviewStudy,
	moveNumber,
	newStudy,
	positionProblem,
	positions,
	setupFen,
	studyPgn,
	tombstone,
	type Study
} from './notebook';
import {
	branchesAt,
	countMoves,
	deleteFrom,
	lineOf,
	noteOn,
	playOn,
	promote,
	withMarksOn,
	withBranchLabel,
	branchStart,
	within,
	withNoteOn,
	marksOn,
	type LinePath
} from './noteTree';

/** Plays moves along a path from a step, returning the study and where it ended */
function play(s: Study, ucis: string[], path: LinePath = [], step = 0) {
	for (const uci of ucis) {
		const fen = positions({ start: s.start, moves: lineOf(s.moves, path) })[step].fen;
		const next = playOn(s, path, step, fen, uci)!;
		s = next.study;
		path = next.path;
		step += 1;
	}
	return { s, path, step };
}
const study = (moves: string[] = []) => play(newStudy(1, 'a'), moves).s;
const sans = (moves: { san: string }[]) => moves.map((m) => m.san);
const noteAt = (s: Study, step: number) => noteOn(s, [], step);
const withNote = (s: Study, step: number, note: string) => withNoteOn(s, [], step, note);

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
		const next = playOn(s, [], 0, START_FEN, 'e2e4')!;
		expect(next.study).toBe(s);
		expect(noteAt(next.study, 2)).toBe('keep me');
	});
	it('refuses an illegal move', () => {
		expect(playOn(study(), [], 0, START_FEN, 'e2e5')).toBeNull();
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

describe('branches', () => {
	// 1. e4 e5 2. Nf3, then 1... c5 as a branch, then 1... e6 as another
	const base = study(['e2e4', 'e7e5', 'g1f3']);
	const sicilian = play(base, ['c7c5', 'g1f3'], [], 1);
	const both = play(sicilian.s, ['e7e6'], [], 1);

	it('a different move starts a branch and keeps the main line', () => {
		expect(sans(sicilian.s.moves)).toEqual(['e4', 'e5', 'Nf3']);
		expect(sicilian.path).toEqual([[1, 0]]);
		expect(sans(lineOf(sicilian.s.moves, sicilian.path))).toEqual(['e4', 'c5', 'Nf3']);
	});
	it('lists every move noted from a position', () => {
		const at = branchesAt(both.s.moves, [], 1);
		expect(at.map((b) => [b.san, b.main])).toEqual([
			['e5', true],
			['c5', false],
			['e6', false]
		]);
		// From inside a branch, the same three, side by side
		expect(sans(branchesAt(both.s.moves, sicilian.path, 1))).toEqual(['e5', 'c5', 'e6']);
	});
	it('a move already noted follows that branch', () => {
		const again = playOn(both.s, [], 1, positions(both.s)[1].fen, 'c7c5')!;
		expect(again.study).toBe(both.s);
		expect(again.path).toEqual([[1, 0]]);
	});
	it('notes go on the branch', () => {
		const s = withNoteOn(sicilian.s, sicilian.path, 2, 'Open Sicilian');
		expect(noteOn(s, sicilian.path, 2)).toBe('Open Sicilian');
		expect(noteOn(s, [], 2)).toBe('');
	});
	it('makes a branch the main line', () => {
		const p = promote(both.s, sicilian.path, 1);
		expect(sans(p.study.moves)).toEqual(['e4', 'c5', 'Nf3']);
		expect(p.path).toEqual([]);
		expect(sans(branchesAt(p.study.moves, [], 1))).toEqual(['c5', 'e5', 'e6']);
		expect(countMoves(p.study.moves)).toBe(countMoves(both.s.moves));
	});
	it('deletes a whole branch, or the rest of a line', () => {
		const gone = deleteFrom(both.s, sicilian.path, 1);
		expect(sans(branchesAt(gone.study.moves, [], 1))).toEqual(['e5', 'e6']);
		expect(gone.path).toEqual([]);
		const cut = deleteFrom(both.s, [], 2);
		expect(sans(cut.study.moves)).toEqual(['e4', 'e5']);
		expect(branchesAt(cut.study.moves, [], 1)).toHaveLength(3);
	});
	it('names a branch, and knows where it starts', () => {
		const named = withBranchLabel(both.s, [[1, 1]], ' French ');
		expect(named.moves[1].variations?.[1][0].label).toBe('French');
		expect(withBranchLabel(named, [[1, 1]], '').moves[1].variations?.[1][0].label).toBeUndefined();
		expect(branchStart([[1, 0]])).toBe(1);
		expect(
			within(
				[
					[1, 0],
					[2, 0]
				],
				[[1, 0]]
			)
		).toBe(true);
		expect(within([], [[1, 0]])).toBe(false);
	});
	it('writes and reads branches as PGN', () => {
		const s = withNoteOn(sicilian.s, sicilian.path, 3, 'Open Sicilian');
		const pgn = studyPgn(s);
		expect(pgn).toContain('1. e4 e5 (1... c5 2. Nf3 {Open Sicilian}) 2. Nf3');
		const back = importText(pgn)!;
		expect(sans(back.moves)).toEqual(['e4', 'e5', 'Nf3']);
		expect(back.moves[1].variations?.[0].map((m) => [m.san, m.note])).toEqual([
			['c5', ''],
			['Nf3', 'Open Sicilian']
		]);
	});
});

describe('drawings', () => {
	it('keeps marks per position, through PGN too', () => {
		let s = withMarksOn(study(['e2e4', 'e7e5']), [], 0, ['d5']);
		s = withMarksOn(s, [], 1, ['r:e4d5', 'y:f7']);
		expect(marksOn(s, [], 1)).toEqual(['r:e4d5', 'y:f7']);
		expect(marksOn(s, [], 2)).toEqual([]);
		const back = importText(studyPgn(s))!;
		expect(back.startMarks).toEqual(['d5']);
		expect(back.moves[0].marks).toEqual(['y:f7', 'r:e4d5']);
		expect(back.moves[0].note).toBe('');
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

describe('review schedule', () => {
	const DAY = 86_400_000;
	it('moves up a box on a clean run, keeps it on one slip, starts over otherwise', () => {
		const first = reviewStudy(undefined, 5, 5, 0);
		expect(first).toEqual({ box: 0, due: 10 * 60_000, at: 0 });
		const second = reviewStudy(first, 5, 5, 0);
		expect(second.box).toBe(1);
		expect(second.due).toBe(DAY);
		expect(reviewStudy({ ...second, box: 3 }, 9, 10, 0).box).toBe(3);
		expect(reviewStudy({ ...second, box: 3 }, 3, 4, 0).box).toBe(0);
		expect(reviewStudy({ ...second, box: 3 }, 6, 10, 0).box).toBe(0);
		expect(reviewStudy({ box: 5, due: 0, at: 0 }, 4, 4, 0).box).toBe(5);
	});
	it('says when it comes back', () => {
		expect(nextReview(0, 10)).toBe('Due for review now');
		expect(nextReview(10 * 60_000, 0)).toBe('Back for review in 10 minutes');
		expect(nextReview(DAY, 0)).toBe('Back for review tomorrow');
		expect(nextReview(7 * DAY, 0)).toBe('Back for review in 7 days');
	});
	it('is due only once quizzed and past its time', () => {
		const study = newStudy(1, 'x');
		expect(isDue(study, 100)).toBe(false);
		expect(isDue({ ...study, review: { box: 0, due: 50, at: 0 } }, 100)).toBe(true);
		expect(isDue({ ...study, review: { box: 0, due: 500, at: 0 } }, 100)).toBe(false);
	});
	it('merges the schedule apart from the edits', () => {
		// Edited on the laptop (later), quizzed on the phone (on the older copy)
		const laptop = { ...newStudy(1, 'x'), title: 'edited', updated: 9 };
		const phone = { ...newStudy(1, 'x'), updated: 5, review: { box: 2, due: 99, at: 20 } };
		const merged = mergeStudies([laptop], [phone])[0];
		expect(merged.title).toBe('edited');
		expect(merged.review?.box).toBe(2);
		const older = { ...laptop, review: { box: 0, due: 1, at: 10 } };
		expect(mergeStudies([older], [phone])[0].review?.at).toBe(20);
		expect(mergeStudies([tombstone(phone, 30)], [phone])[0].review).toBeUndefined();
	});
});
