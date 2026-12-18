// The Notebook (/tools/notebook): studies you build yourself. A study is a starting position you
// set up by hand (or paste), a line of moves played from it, and a note on every position along
// the way. You play through it step by step, or get quizzed on your side's moves.
// Kept in this browser and, when signed in, on the account ($lib/notebook.svelte.ts).
import { Chess } from 'chess.js';

export type Side = 'white' | 'black';

export interface NoteMove {
	/** The move as UCI, like "e2e4" or "e7e8q" */
	uci: string;
	san: string;
	/** The note on the position after this move */
	note: string;
}

export interface Study {
	id: string;
	title: string;
	/** The starting position, a full FEN */
	start: string;
	/** The note on the starting position */
	startNote: string;
	moves: NoteMove[];
	orientation: Side;
	created: number;
	updated: number;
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

/** The note on a step: the start's, or the one after that move */
export const noteAt = (study: Study, step: number) =>
	step === 0 ? study.startNote : (study.moves[step - 1]?.note ?? '');

/** The same study with the note on one step changed */
export function withNote(study: Study, step: number, note: string): Study {
	if (step === 0) return { ...study, startNote: note };
	return {
		...study,
		moves: study.moves.map((move, i) => (i === step - 1 ? { ...move, note } : move))
	};
}

/**
 * Plays `uci` from step `step`. The same move as the one already there just moves along; a
 * different one replaces it and drops the moves after it (returned, so they can be put back).
 */
export function playAt(
	study: Study,
	step: number,
	uci: string
): { study: Study; dropped: NoteMove[] } | null {
	const fen = positions(study)[step]?.fen;
	if (!fen) return null;
	const chess = new Chess(fen);
	let san: string;
	try {
		san = chess.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san;
	} catch {
		return null;
	}
	if (study.moves[step]?.uci === uci) return { study, dropped: [] };
	return {
		study: { ...study, moves: [...study.moves.slice(0, step), { uci, san, note: '' }] },
		dropped: study.moves.slice(step)
	};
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
 * Reads a FEN, or a PGN with its moves and {comments} (comments become the notes). Null when
 * it's neither.
 */
export function importText(text: string): Pick<Study, 'start' | 'startNote' | 'moves'> | null {
	const trimmed = text.trim();
	if (!trimmed) return null;
	try {
		if (!/^\[|\d+\./.test(trimmed)) {
			const chess = new Chess(trimmed);
			return { start: chess.fen(), startNote: '', moves: [] };
		}
		const game = new Chess();
		game.loadPgn(trimmed);
		const comments = new Map(game.getComments().map((c) => [c.fen, c.comment]));
		const history = game.history({ verbose: true });
		const start = history[0]?.before ?? game.fen();
		return {
			start,
			startNote: comments.get(start) ?? '',
			moves: history.map((move) => ({
				uci: move.from + move.to + (move.promotion ?? ''),
				san: move.san,
				note: comments.get(move.after) ?? ''
			}))
		};
	} catch {
		return null;
	}
}

/** The study as PGN, its notes as {comments}, to paste into Lichess or chess.com */
export function studyPgn(study: Study) {
	const chess = new Chess(study.start);
	chess.setHeader('Event', titleOf(study));
	if (study.start !== START_FEN) {
		chess.setHeader('SetUp', '1');
		chess.setHeader('FEN', study.start);
	}
	if (study.startNote.trim()) chess.setComment(study.startNote.trim());
	for (const move of study.moves) {
		try {
			chess.move({ from: move.uci.slice(0, 2), to: move.uci.slice(2, 4), promotion: move.uci[4] });
		} catch {
			break;
		}
		if (move.note.trim()) chess.setComment(move.note.trim());
	}
	return chess.pgn();
}

/** Whether a move played matches the study's (the board always promotes to a queen) */
export const sameMove = (played: string, expected: string) =>
	played.slice(0, 4) === expected.slice(0, 4);

/**
 * Two copies of the notebook (this browser's and the account's) as one: per study, the copy
 * changed last wins, and a deletion counts as a change.
 */
export function mergeStudies(a: Study[], b: Study[]): Study[] {
	const byId = new Map<string, Study>();
	for (const study of [...a, ...b]) {
		const have = byId.get(study.id);
		if (!have || study.updated > have.updated) byId.set(study.id, study);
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
