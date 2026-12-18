// The Notebook (/notebook): studies you build yourself. A study is a starting position you
// set up by hand (or paste), a line of moves played from it, and a note on every position along
// the way. You play through it step by step, or get quizzed on your side's moves.
// Kept in this browser and, when signed in, on the account ($lib/notebook.svelte.ts).
import { Chess } from 'chess.js';
import { movetext, readMovetext } from './noteTree';
import { marksToPgn } from './marks';
import { TOP_BOX, WAIT } from './review';

export type Side = 'white' | 'black';

export interface NoteMove {
	/** The move as UCI, like "e2e4" or "e7e8q" */
	uci: string;
	san: string;
	/** The note on the position after this move */
	note: string;
	/** A name for the branch this move starts, like "Najdorf" (first move of a branch only) */
	label?: string;
	/** Arrows and circles drawn on the position after this move ($lib/marks.ts) */
	marks?: string[];
	/** Other moves played instead of this one, each a line of its own ($lib/noteTree.ts) */
	variations?: NoteMove[][];
}

/** When a study's quiz comes back (spaced repetition, the same boxes as the blunder cards) */
export interface StudyReview {
	/** 0 = still learning, up to TOP_BOX = known */
	box: number;
	/** When it's due again, in ms */
	due: number;
	/** When it was last quizzed, in ms: the later of two copies wins when they merge */
	at: number;
}

export interface Study {
	id: string;
	title: string;
	/** The starting position, a full FEN */
	start: string;
	/** The note on the starting position */
	startNote: string;
	/** Arrows and circles drawn on the starting position */
	startMarks?: string[];
	moves: NoteMove[];
	orientation: Side;
	created: number;
	updated: number;
	/** Its review schedule, once it's been quizzed. Not an edit: changing it leaves `updated` */
	review?: StudyReview;
	/** Deleted: kept as a stub so the deletion reaches the other devices too */
	deleted?: boolean;
}

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
export const EMPTY_BOARD = '8/8/8/8/8/8/8/8';

export function newStudy(now = Date.now(), id: string = crypto.randomUUID()): Study {
	return {
		id,
		title: '',
		start: START_FEN,
		startNote: '',
		moves: [],
		orientation: 'white',
		created: now,
		updated: now
	};
}

/** A study's name, or a stand-in while it has none */
export const titleOf = (study: Study) => study.title.trim() || 'Untitled study';

/** Each position in the study, from the start (step 0) to after the last move */
export function positions(study: Pick<Study, 'start' | 'moves'>) {
	const chess = new Chess(study.start);
	const out: { fen: string; lastMove?: [string, string] }[] = [{ fen: chess.fen() }];
	for (const move of study.moves) {
		try {
			chess.move({ from: move.uci.slice(0, 2), to: move.uci.slice(2, 4), promotion: move.uci[4] });
		} catch {
			break;
		}
		out.push({ fen: chess.fen(), lastMove: [move.uci.slice(0, 2), move.uci.slice(2, 4)] });
	}
	return out;
}

/** Moves as "1. e4 e5 2. Nf3", numbered from the start position's move number */
export function moveNumber(start: string, index: number) {
	const [, turn, , , , full] = start.split(' ');
	const ply = index + (turn === 'b' ? 1 : 0);
	return { number: Number(full || 1) + Math.floor(ply / 2), white: ply % 2 === 0 };
}

/** The side to move in a FEN */
export const turnOf = (fen: string): Side => (fen.split(' ')[1] === 'b' ? 'black' : 'white');

/**
 * A full FEN from a board laid out by hand and the side to move. Castling is allowed wherever
 * the king and rook still stand on their starting squares; no en passant.
 */
export function setupFen(board: string, turn: Side) {
	const rows = board.split(' ')[0].split('/');
	const at = (square: string) => {
		const file = square.charCodeAt(0) - 97;
		const row = rows[8 - Number(square[1])] ?? '';
		let col = 0;
		for (const ch of row) {
			if (/\d/.test(ch)) col += Number(ch);
			else if (col++ === file) return ch;
			if (col > file) return '';
		}
		return '';
	};
	let castling = '';
	if (at('e1') === 'K' && at('h1') === 'R') castling += 'K';
	if (at('e1') === 'K' && at('a1') === 'R') castling += 'Q';
	if (at('e8') === 'k' && at('h8') === 'r') castling += 'k';
	if (at('e8') === 'k' && at('a8') === 'r') castling += 'q';
	return `${rows.join('/')} ${turn === 'white' ? 'w' : 'b'} ${castling || '-'} - 0 1`;
}

/** Why a set-up position can't be played from, or null when it can */
export function positionProblem(fen: string): string | null {
	const board = fen.split(' ')[0];
	const count = (piece: string) => board.split(piece).length - 1;
	if (count('K') !== 1 || count('k') !== 1) return 'Each side needs exactly one king.';
	const [top, , , , , , , bottom] = board.split('/');
	if (/[pP]/.test(top + bottom)) return 'Pawns can’t stand on the first or last rank.';
	try {
		new Chess(fen);
	} catch {
		return 'That position isn’t legal.';
	}
	// The side that just moved can't have left its own king in check
	const flipped = fen.replace(/ ([wb]) /, (_, t) => ` ${t === 'w' ? 'b' : 'w'} `);
	if (new Chess(flipped, { skipValidation: true }).inCheck()) {
		const [mover, waiting] = turnOf(fen) === 'white' ? ['White', 'Black'] : ['Black', 'White'];
		return `${waiting} is in check, but it’s ${mover}’s move.`;
	}
	return null;
}

/**
 * Reads a FEN, or a PGN with its moves, {comments} (they become the notes) and (branches). Null
 * when it's neither.
 */
export function importText(
	text: string
): Pick<Study, 'start' | 'startNote' | 'startMarks' | 'moves'> | null {
	const trimmed = text.trim();
	if (!trimmed) return null;
	try {
		if (!/^\[|\d+\./.test(trimmed)) {
			const chess = new Chess(trimmed);
			return { start: chess.fen(), startNote: '', moves: [] };
		}
		const fen = trimmed.match(/\[FEN "([^"]+)"\]/)?.[1];
		const start = fen ? new Chess(fen).fen() : START_FEN;
		const read = readMovetext(trimmed, start);
		if (!read || (!read.moves.length && !fen)) return null;
		return {
			start,
			startNote: read.startNote,
			...(read.startMarks.length && { startMarks: read.startMarks }),
			moves: read.moves
		};
	} catch {
		return null;
	}
}

/** The study as PGN, its notes as {comments} and its branches as (variations), to paste into
 *  Lichess or chess.com */
export function studyPgn(study: Study) {
	const headers = [`[Event "${titleOf(study).replace(/"/g, "'")}"]`];
	if (study.start !== START_FEN) headers.push('[SetUp "1"]', `[FEN "${study.start}"]`);
	const opening =
		`${marksToPgn(study.startMarks ?? [])} ${study.startNote.trim().replace(/[{}]/g, '')}`.trim();
	const start = opening ? `{${opening}} ` : '';
	return `${headers.join('\n')}\n\n${start}${movetext(study.moves, study.start)} *`.trim();
}

/** Whether a move played matches the study's (the board always promotes to a queen) */
export const sameMove = (played: string, expected: string) =>
	played.slice(0, 4) === expected.slice(0, 4);

/**
 * A study's schedule after a quiz run. Every move found first try moves it up a box (it comes
 * back later each time); one slip with 80% or more right keeps its box; worse starts it over.
 */
export function reviewStudy(
	previous: StudyReview | undefined,
	firstTry: number,
	asked: number,
	now = Date.now()
): StudyReview {
	const was = previous?.box ?? -1;
	const box =
		firstTry >= asked
			? Math.min(was + 1, TOP_BOX)
			: asked - firstTry <= 1 && firstTry / asked >= 0.8
				? Math.max(was, 0)
				: 0;
	return { box, due: now + WAIT[box], at: now };
}

/** When a study's quiz comes back, in words: "Back in 3 days" */
export function nextReview(due: number, now = Date.now()) {
	const minutes = Math.round((due - now) / 60_000);
	if (minutes <= 0) return 'Due for review now';
	if (minutes < 60) return `Back for review in ${minutes} minute${minutes === 1 ? '' : 's'}`;
	const days = Math.round(minutes / 1440);
	if (days <= 1) return minutes < 1440 ? 'Back for review later today' : 'Back for review tomorrow';
	return `Back for review in ${days} days`;
}

/** Whether a quizzed study is due again (one never quizzed isn't on the schedule) */
export const isDue = (study: Study, now = Date.now()) =>
	Boolean(study.review && study.review.due <= now);

/** The later of two review schedules */
const laterReview = (a?: StudyReview, b?: StudyReview) => (!a ? b : !b ? a : b.at > a.at ? b : a);

/**
 * Two copies of the notebook (this browser's and the account's) as one: per study, the copy
 * changed last wins, and a deletion counts as a change. The review schedule merges on its own
 * (the later quiz wins), so a quiz on one device never overwrites an edit made on another.
 */
export function mergeStudies(a: Study[], b: Study[]): Study[] {
	const byId = new Map<string, Study>();
	for (const study of [...a, ...b]) {
		const have = byId.get(study.id);
		const winner = !have || study.updated > have.updated ? study : have;
		const review = laterReview(have?.review, study.review);
		byId.set(study.id, review && !winner.deleted ? { ...winner, review } : winner);
	}
	return [...byId.values()].sort((x, y) => y.updated - x.updated);
}

/** A deleted study, kept only as a stub */
export const tombstone = (study: Study, now = Date.now()): Study => ({
	...newStudy(study.created, study.id),
	updated: now,
	deleted: true
});

/** Whether a saved value looks like a notebook (from the account or an old copy) */
export function isStudyList(value: unknown): value is Study[] {
	return (
		Array.isArray(value) &&
		value.every(
			(s) =>
				s &&
				typeof s.id === 'string' &&
				typeof s.start === 'string' &&
				Array.isArray(s.moves) &&
				typeof s.updated === 'number'
		)
	);
}
