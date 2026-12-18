// Arrows and circles drawn on a board, kept as short strings: "e2e4" is an arrow, "d5" a
// circle, with a color prefix ("r:" red, "b:" blue, "y:" yellow; none is green). The same
// format the Library's diagrams use ($lib/data/library.ts). The Notebook saves them on each
// position, and writes them into PGN the way Lichess and chess.com do: [%cal Ge2e4] [%csl Rd5].

export type MarkColor = 'green' | 'red' | 'blue' | 'yellow';
export const MARK_COLORS: MarkColor[] = ['green', 'red', 'blue', 'yellow'];

const PREFIX: Record<MarkColor, string> = { green: '', red: 'r:', blue: 'b:', yellow: 'y:' };
const FROM_PREFIX: Record<string, MarkColor> = { r: 'red', b: 'blue', y: 'yellow' };

export interface Mark {
	from: string;
	to: string;
	color: MarkColor;
}

export function parseMark(mark: string): Mark {
	const [prefix, squares] = mark.includes(':') ? mark.split(':') : ['', mark];
	const color = FROM_PREFIX[prefix] ?? 'green';
	return { from: squares.slice(0, 2), to: squares.slice(2, 4) || squares.slice(0, 2), color };
}

export const formatMark = ({ from, to, color }: Mark) =>
	PREFIX[color] + from + (to && to !== from ? to : '');

/**
 * Adds a mark, or takes it away: the same arrow or circle drawn again in the same color goes;
 * in another color it changes color.
 */
export function toggleMark(marks: string[], next: Mark): string[] {
	const same = (m: Mark) => m.from === next.from && m.to === next.to;
	const found = marks.map(parseMark).find(same);
	const rest = marks.filter((m) => !same(parseMark(m)));
	return found?.color === next.color ? rest : [...rest, formatMark(next)];
}

// ── In PGN comments ──────────────────────────────────────────────────
const PGN_COLOR: Record<MarkColor, string> = { green: 'G', red: 'R', blue: 'B', yellow: 'Y' };
const FROM_PGN: Record<string, MarkColor> = { G: 'green', R: 'red', B: 'blue', Y: 'yellow' };

/** Marks as PGN commands: "[%csl Gd5][%cal Re2e4]" */
export function marksToPgn(marks: string[]) {
	const parsed = marks.map(parseMark);
	const circles = parsed.filter((m) => m.from === m.to).map((m) => PGN_COLOR[m.color] + m.from);
	const arrows = parsed
		.filter((m) => m.from !== m.to)
		.map((m) => PGN_COLOR[m.color] + m.from + m.to);
	return [
		circles.length ? `[%csl ${circles.join(',')}]` : '',
		arrows.length ? `[%cal ${arrows.join(',')}]` : ''
	].join('');
}

/** A PGN comment split into its text and its marks */
export function marksFromPgn(comment: string): { text: string; marks: string[] } {
	const marks: string[] = [];
	const text = comment
		.replace(/\[%(csl|cal)\s+([^\]]*)\]/g, (_, kind: string, list: string) => {
			for (const item of list.split(',').map((s) => s.trim())) {
				const match = item.match(/^([GRBY])([a-h][1-8])([a-h][1-8])?$/);
				if (!match) continue;
				const [, c, from, to] = match;
				if ((kind === 'cal') !== Boolean(to)) continue;
				marks.push(formatMark({ from, to: to ?? from, color: FROM_PGN[c] }));
			}
			return '';
		})
		.trim();
	return { text, marks };
}
