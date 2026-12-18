// Formatting for Notebook notes: a small, chess-flavoured Markdown. Parsed into blocks and pieces
// of text (never HTML), so NoteText.svelte draws them as elements and nothing a note says can run.
//
//   # Heading            a line starting with "# "
//   - point / * point    a bulleted list
//   **bold**  *italic*
//   Nf3  exd5  O-O  e8=Q+   moves stand out on their own
//   Nf3!  Bxh7+!!  Qd2?  Ke2??  g4!?  h3?!   a mark right after a move colours it
//   > Key idea           a line starting with "> " is a callout
//   +−  ±  ⩲  ⩱  ∓  −+  ∞   the usual evaluation signs stand out too

export type Glyph = '!!' | '!' | '!?' | '?!' | '?' | '??';
export type Inline =
	| { kind: 'text'; text: string }
	| { kind: 'bold'; text: string }
	| { kind: 'italic'; text: string }
	| { kind: 'move'; text: string; glyph?: Glyph }
	| { kind: 'eval'; text: string };
export type Block =
	| { kind: 'heading'; inline: Inline[] }
	| { kind: 'para'; lines: Inline[][] }
	| { kind: 'list'; items: Inline[][] }
	| { kind: 'callout'; lines: Inline[][] };

/** What each mark means, for its title and colour */
export const GLYPHS: Record<Glyph, string> = {
	'!!': 'Brilliant',
	'!': 'Good move',
	'!?': 'Interesting',
	'?!': 'Dubious',
	'?': 'Mistake',
	'??': 'Blunder'
};

/** The evaluation signs, as the toolbar offers them */
export const EVALS = {
	'+−': 'White is winning',
	'±': 'White is clearly better',
	'⩲': 'White is slightly better',
	'=': 'Equal',
	'⩱': 'Black is slightly better',
	'∓': 'Black is clearly better',
	'−+': 'Black is winning',
	'∞': 'Unclear'
} as const;

// A move in SAN: castling, a piece move, a pawn capture or push (with promotion), then + or #
const MOVE = String.raw`(?:O-O(?:-O)?|[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8](?:=[QRBN])?|[a-h][1-8](?:=[QRBN])?)[+#]?`;
const INLINE = new RegExp(
	String.raw`\*\*(.+?)\*\*|\*(.+?)\*|(?<![\w-])(${MOVE})(!!|\?\?|!\?|\?!|!|\?)?(?![\w-])|(\+−|−\+|[±∓⩲⩱∞])`,
	'g'
);

/** One line's bold, italic and moves */
export function parseInline(line: string): Inline[] {
	const out: Inline[] = [];
	let last = 0;
	for (const match of line.matchAll(INLINE)) {
		const at = match.index ?? 0;
		if (at > last) out.push({ kind: 'text', text: line.slice(last, at) });
		if (match[1] !== undefined) out.push({ kind: 'bold', text: match[1] });
		else if (match[2] !== undefined) out.push({ kind: 'italic', text: match[2] });
		else if (match[3] !== undefined) {
			out.push({ kind: 'move', text: match[3], glyph: match[4] as Glyph | undefined });
		} else out.push({ kind: 'eval', text: match[5] });
		last = at + match[0].length;
	}
	if (last < line.length) out.push({ kind: 'text', text: line.slice(last) });
	return out;
}

/** A note as blocks: headings, lists, and paragraphs split by blank lines */
export function parseNote(note: string): Block[] {
	const blocks: Block[] = [];
	for (const raw of note.replace(/\r\n?/g, '\n').split('\n')) {
		const line = raw.trimEnd();
		const top = blocks.at(-1);
		if (!line.trim()) {
			blocks.push({ kind: 'para', lines: [] });
			continue;
		}
		const heading = /^#{1,3}\s+(.*)$/.exec(line);
		const item = /^\s*[-*•]\s+(.*)$/.exec(line);
		const callout = /^>\s?(.*)$/.exec(line);
		if (callout) {
			if (top?.kind === 'callout') top.lines.push(parseInline(callout[1]));
			else blocks.push({ kind: 'callout', lines: [parseInline(callout[1])] });
		} else if (heading) blocks.push({ kind: 'heading', inline: parseInline(heading[1]) });
		else if (item) {
			if (top?.kind === 'list') top.items.push(parseInline(item[1]));
			else blocks.push({ kind: 'list', items: [parseInline(item[1])] });
		} else if (top?.kind === 'para') top.lines.push(parseInline(line));
		else blocks.push({ kind: 'para', lines: [parseInline(line)] });
	}
	return blocks.filter((b) => b.kind !== 'para' || b.lines.length);
}

/**
 * The textarea after a toolbar button: wraps the selection in `mark` (bold, italic), or puts
 * `prefix` at the start of each selected line (list, heading). Returns the new text and selection.
 */
export function applyFormat(
	text: string,
	start: number,
	end: number,
	format: { wrap: string } | { prefix: string } | { insert: string }
): { text: string; start: number; end: number } {
	if ('wrap' in format) {
		const { wrap } = format;
		const inner = text.slice(start, end) || 'text';
		const next = text.slice(0, start) + wrap + inner + wrap + text.slice(end);
		return { text: next, start: start + wrap.length, end: start + wrap.length + inner.length };
	}
	if ('insert' in format) {
		const next = text.slice(0, end) + format.insert + text.slice(end);
		const at = end + format.insert.length;
		return { text: next, start: at, end: at };
	}
	const lineStart = text.lastIndexOf('\n', start - 1) + 1;
	const lines = text.slice(lineStart, end).split('\n');
	const all = lines.every((l) => l.startsWith(format.prefix));
	const changed = lines
		.map((l) => (all ? l.slice(format.prefix.length) : format.prefix + l))
		.join('\n');
	const next = text.slice(0, lineStart) + changed + text.slice(end);
	const shift = changed.length - (end - lineStart);
	return {
		text: next,
		start: Math.max(lineStart, start + (all ? -format.prefix.length : format.prefix.length)),
		end: end + shift
	};
}
