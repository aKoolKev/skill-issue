// Branches in a Notebook study ($lib/notebook.ts). A study's moves are its main line; any move
// can carry `variations`: other moves played instead of it, each a line of its own (the same
// shape PGN uses, so old studies with no branches still read as they are).
//
// Where you are is a `path` plus a `step`. The path says which branch to take at each fork
// ([index in that line, which variation]); following it from the start gives the line you're
// on (`lineOf`), and `step` counts moves along that line (0 is the start position).
import { Chess } from 'chess.js';
import type { NoteMove, Study } from './notebook';
import { marksFromPgn, marksToPgn } from './marks';

export type Fork = [at: number, variation: number];
export type LinePath = Fork[];

/** The moves of the line a path picks, from the start */
export function lineOf(moves: NoteMove[], path: LinePath): NoteMove[] {
	const out: NoteMove[] = [];
	let seq = moves;
	for (const [at, v] of path) {
		const next = seq[at]?.variations?.[v];
		if (!next) break;
		out.push(...seq.slice(0, at));
		seq = next;
	}
	return [...out, ...seq];
}

/** Where ply `ply` of the line sits: which level of the path (0 = main line) and its index there */
function locate(moves: NoteMove[], path: LinePath, ply: number) {
	let offset = 0;
	for (let level = 0; level < path.length; level++) {
		const at = path[level][0];
		if (ply < offset + at) return { level, index: ply - offset };
		offset += at;
	}
	return { level: path.length, index: ply - offset };
}

/** The moves with the line at `level` of the path rebuilt by `fn` */
function updateLine(
	moves: NoteMove[],
	path: LinePath,
	level: number,
	fn: (line: NoteMove[]) => NoteMove[]
): NoteMove[] {
	if (level === 0) return fn(moves);
	const [at, v] = path[0];
	return moves.map((move, i) =>
		i !== at
			? move
			: {
					...move,
					variations: move.variations?.map((line, j) =>
						j !== v ? line : updateLine(line, path.slice(1), level - 1, fn)
					)
				}
	);
}

/**
 * The move a fork at this ply hangs on: the first move of a branch belongs to the fork on its
 * parent's move, so two branches at one ply sit side by side rather than one inside the other.
 */
function anchor(moves: NoteMove[], path: LinePath, ply: number) {
	let { level, index } = locate(moves, path, ply);
	while (index === 0 && level > 0) {
		index = path[level - 1][0];
		level -= 1;
	}
	return { level, index };
}

function lineAtLevel(moves: NoteMove[], path: LinePath, level: number) {
	let seq = moves;
	for (const [at, v] of path.slice(0, level)) seq = seq[at].variations![v];
	return seq;
}

export interface Branch {
	san: string;
	uci: string;
	/** The path that takes this branch here */
	path: LinePath;
	/** The main move here (not a variation) */
	main: boolean;
}

/** Every move noted from the position at `step`: the one the line takes and its alternatives */
export function branchesAt(moves: NoteMove[], path: LinePath, step: number): Branch[] {
	if (step >= lineOf(moves, path).length) return [];
	const { level, index } = anchor(moves, path, step);
	const move = lineAtLevel(moves, path, level)[index];
	const base = path.slice(0, level);
	return [
		{ san: move.san, uci: move.uci, path: base, main: true },
		...(move.variations ?? []).map((line, v) => ({
			san: line[0].san,
			uci: line[0].uci,
			path: [...base, [index, v] as Fork],
			main: false
		}))
	];
}

/** The note on a step: the start's, or the one after that move of the line */
export function noteOn(study: Study, path: LinePath, step: number) {
	return step === 0 ? study.startNote : (lineOf(study.moves, path)[step - 1]?.note ?? '');
}

/** The study with one step of the line changed: its note, its marks */
function patchOn(
	study: Study,
	path: LinePath,
	step: number,
	patch: { note?: string; marks?: string[] }
): Study {
	if (step === 0) {
		return {
			...study,
			...(patch.note !== undefined && { startNote: patch.note }),
			...(patch.marks !== undefined && { startMarks: patch.marks })
		};
	}
	const { level, index } = locate(study.moves, path, step - 1);
	return {
		...study,
		moves: updateLine(study.moves, path, level, (line) =>
			line.map((move, i) => (i === index ? { ...move, ...patch } : move))
		)
	};
}

/** The study with the note on one step of the line changed */
export const withNoteOn = (study: Study, path: LinePath, step: number, note: string) =>
	patchOn(study, path, step, { note });

/** The arrows and circles drawn on a step */
export function marksOn(study: Study, path: LinePath, step: number): string[] {
	return (step === 0 ? study.startMarks : lineOf(study.moves, path)[step - 1]?.marks) ?? [];
}

/** The study with the drawing on one step of the line changed */
export const withMarksOn = (study: Study, path: LinePath, step: number, marks: string[]) =>
	patchOn(study, path, step, { marks });

const playable = (fen: string, uci: string) => {
	try {
		return new Chess(fen).move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
			.san;
	} catch {
		return null;
	}
};

/**
 * Plays `uci` from step `step` (whose position is `fen`). A move already noted here just
 * follows that branch; at the end of the line it's added on; anywhere else it starts a new
 * branch, and nothing is lost. Null when the move isn't legal.
 */
export function playOn(
	study: Study,
	path: LinePath,
	step: number,
	fen: string,
	uci: string
): { study: Study; path: LinePath } | null {
	const san = playable(fen, uci);
	if (!san) return null;
	const line = lineOf(study.moves, path);
	const same = (a: string) => a.slice(0, 4) === uci.slice(0, 4) && (a[4] ?? '') === (uci[4] ?? '');
	if (line[step] && same(line[step].uci)) return { study, path };
	const known = branchesAt(study.moves, path, step).find((b) => same(b.uci));
	if (known) return { study, path: known.path };
	const move: NoteMove = { uci, san, note: '' };
	if (step >= line.length) {
		return {
			study: { ...study, moves: updateLine(study.moves, path, path.length, (l) => [...l, move]) },
			path
		};
	}
	const { level, index } = anchor(study.moves, path, step);
	const count = lineAtLevel(study.moves, path, level)[index].variations?.length ?? 0;
	return {
		study: {
			...study,
			moves: updateLine(study.moves, path, level, (l) =>
				l.map((m, i) => (i === index ? { ...m, variations: [...(m.variations ?? []), [move]] } : m))
			)
		},
		path: [...path.slice(0, level), [index, count]]
	};
}

/**
 * Deletes the line's moves from `step` on. When that's the whole of a branch, the branch goes;
 * on the main line, the rest of the line goes (with any branches off it).
 */
export function deleteFrom(
	study: Study,
	path: LinePath,
	step: number
): { study: Study; path: LinePath } {
	const { level, index } = locate(study.moves, path, step);
	if (index === 0 && level > 0) {
		const [at, v] = path[level - 1];
		const parent = path.slice(0, level - 1);
		return {
			study: {
				...study,
				moves: updateLine(study.moves, path, level - 1, (l) =>
					l.map((m, i) => {
						if (i !== at) return m;
						const variations = (m.variations ?? []).filter((_, j) => j !== v);
						return { ...m, variations: variations.length ? variations : undefined };
					})
				)
			},
			path: parent
		};
	}
	return {
		study: {
			...study,
			moves: updateLine(study.moves, path, level, (l) => l.slice(0, index))
		},
		path: path.slice(0, level)
	};
}

/** Whether the move at `step` (1-based, the move just played) sits on a branch, not the main line */
export const onBranch = (path: LinePath) => path.length > 0;

/**
 * Makes the branch the line takes at `step` the main line there: it swaps places with the main
 * move, which becomes a branch. The line on the board stays the same.
 */
export function promote(
	study: Study,
	path: LinePath,
	step: number
): { study: Study; path: LinePath } {
	const { level, index } = anchor(study.moves, path, step);
	if (level >= path.length) return { study, path };
	const [, v] = path[level];
	const deeper = path.slice(level + 1);
	return {
		study: {
			...study,
			moves: updateLine(study.moves, path, level, (l) => {
				const old = l.slice(index);
				const others = old[0].variations ?? [];
				const chosen = others[v];
				const demoted = [{ ...old[0], variations: undefined }, ...old.slice(1)];
				const first = {
					...chosen[0],
					variations: [demoted, ...others.filter((_, j) => j !== v)]
				};
				return [...l.slice(0, index), first, ...chosen.slice(1)];
			})
		},
		// The chosen line now continues the parent line, so its forks shift by `index`
		path: [...path.slice(0, level), ...deeper.map(([at, w]) => [at + index, w] as Fork)]
	};
}

/** The ply a branch starts at: its path's fork indexes added up */
export const branchStart = (branch: LinePath) => branch.reduce((sum, [at]) => sum + at, 0);

/** The study with a branch (given by the path that ends on it) named, or its name cleared */
export function withBranchLabel(study: Study, branch: LinePath, label: string): Study {
	if (!branch.length) return study;
	return {
		...study,
		moves: updateLine(study.moves, branch, branch.length, (line) =>
			line.map((move, i) => (i === 0 ? { ...move, label: label.trim() || undefined } : move))
		)
	};
}

/** Whether `path` runs through `branch` (the line on the board is in that branch) */
export const within = (path: LinePath, branch: LinePath) =>
	branch.every((fork, i) => path[i]?.[0] === fork[0] && path[i]?.[1] === fork[1]);

/** How many moves a study holds, branches included */
export function countMoves(moves: NoteMove[]): number {
	return moves.reduce(
		(sum, m) => sum + 1 + (m.variations ?? []).reduce((s, line) => s + countMoves(line), 0),
		0
	);
}

/** Every note in a study, branches included */
export function countNotes(moves: NoteMove[]): number {
	return moves.reduce(
		(sum, m) =>
			sum +
			(m.note.trim() ? 1 : 0) +
			(m.variations ?? []).reduce((s, line) => s + countNotes(line), 0),
		0
	);
}

// ── PGN with branches ────────────────────────────────────────────────

/** The movetext of a line and its branches, as PGN: "1. e4 (1. d4 d5) 1... e5" */
export function movetext(moves: NoteMove[], start: string): string {
	const [, turn, , , , full] = start.split(' ');
	const firstPly = turn === 'b' ? 1 : 0;
	const startNumber = Number(full || 1);
	const out: string[] = [];
	const comment = (text: string) => `{${text.trim().replace(/[{}]/g, '')}}`;
	function walk(line: NoteMove[], ply: number) {
		let needNumber = true;
		line.forEach((move, i) => {
			const p = ply + i;
			const number = startNumber + Math.floor((p + firstPly) / 2);
			const white = (p + firstPly) % 2 === 0;
			if (white) out.push(`${number}.`);
			else if (needNumber) out.push(`${number}...`);
			out.push(move.san);
			needNumber = false;
			const drawn = marksToPgn(move.marks ?? []);
			if (move.note.trim() || drawn) {
				out.push(comment(`${drawn} ${move.note}`));
				needNumber = true;
			}
			for (const variation of move.variations ?? []) {
				out.push('(');
				walk(variation, p);
				out.push(')');
				needNumber = true;
			}
		});
	}
	walk(moves, 0);
	return out.join(' ').replace(/\( /g, '(').replace(/ \)/g, ')');
}

/**
 * Reads PGN movetext with its comments and (branches), from the start position. Comments
 * before the first move are the start's note. Null when a move doesn't fit the position.
 */
export function readMovetext(text: string, start: string) {
	const tokens =
		text
			// Headers only ([Event "…"]), not the [%cal …] drawings inside comments
			.replace(/\[[A-Za-z]\w*\s+"[^"]*"\]/g, ' ')
			.match(/\{[^}]*\}|\(|\)|[^\s(){}]+/g)
			?.filter(
				(t) => !/^\d+\.+$/.test(t) && !/^\$\d+$/.test(t) && !/^(1-0|0-1|1\/2-1\/2|\*)$/.test(t)
			)
			.map((t) => t.replace(/^\d+\.+/, '')) ?? [];
	let at = 0;
	let startNote = '';
	const startMarks: string[] = [];
	function line(fen: string, top: boolean): NoteMove[] | null {
		const out: NoteMove[] = [];
		const before: string[] = [];
		let current = fen;
		while (at < tokens.length) {
			const t = tokens[at++];
			if (t === ')') return top ? null : out;
			if (t.startsWith('{')) {
				const { text: body, marks } = marksFromPgn(t.slice(1, -1));
				const join = (a: string, b: string) => [a, b].filter(Boolean).join(' ');
				if (out.length) {
					const last = out[out.length - 1];
					last.note = join(last.note, body);
					if (marks.length) last.marks = [...(last.marks ?? []), ...marks];
				} else if (top) {
					startNote = join(startNote, body);
					startMarks.push(...marks);
				}
				continue;
			}
			if (t === '(') {
				if (!out.length) return null;
				const variation = line(before[before.length - 1], false);
				if (!variation) return null;
				if (variation.length) {
					const last = out[out.length - 1];
					last.variations = [...(last.variations ?? []), variation];
				}
				continue;
			}
			const chess = new Chess(current);
			let played;
			try {
				played = chess.move(t.replace(/[!?]+$/, ''));
			} catch {
				return null;
			}
			before.push(current);
			current = chess.fen();
			out.push({
				uci: played.from + played.to + (played.promotion ?? ''),
				san: played.san,
				note: ''
			});
		}
		return top ? out : null;
	}
	const moves = line(start, true);
	return moves ? { moves, startNote, startMarks } : null;
}
