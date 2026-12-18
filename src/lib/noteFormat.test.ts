import { describe, expect, it } from 'vitest';
import { applyFormat, parseInline, parseNote } from './noteFormat';

describe('parseInline', () => {
	it('finds bold, italic and moves with their marks', () => {
		expect(parseInline('**Plan:** push *now* with Nf3! then exd5??')).toEqual([
			{ kind: 'bold', text: 'Plan:' },
			{ kind: 'text', text: ' push ' },
			{ kind: 'italic', text: 'now' },
			{ kind: 'text', text: ' with ' },
			{ kind: 'move', text: 'Nf3', glyph: '!' },
			{ kind: 'text', text: ' then ' },
			{ kind: 'move', text: 'exd5', glyph: '??' }
		]);
	});
	it('reads castling, checks and promotions', () => {
		const moves = parseInline('O-O-O, Bxh7+!! and e8=Q#')
			.filter((p) => p.kind === 'move')
			.map((p) => p.text);
		expect(moves).toEqual(['O-O-O', 'Bxh7+', 'e8=Q#']);
	});
	it('leaves words that only look like squares alone', () => {
		expect(parseInline('see a4paper and h3-file').every((p) => p.kind === 'text')).toBe(true);
		expect(parseInline('Is it good?')).toEqual([{ kind: 'text', text: 'Is it good?' }]);
	});
});

describe('colours and highlights', () => {
	it('reads coloured and highlighted text', () => {
		expect(parseInline('{red:Danger} on ==the long diagonal==')).toEqual([
			{ kind: 'color', color: 'red', text: 'Danger' },
			{ kind: 'text', text: ' on ' },
			{ kind: 'mark', text: 'the long diagonal' }
		]);
	});
	it('wraps a selection in a colour', () => {
		expect(applyFormat('a weak square', 2, 6, { color: 'gold' }).text).toBe('a {gold:weak} square');
	});
});

describe('parseNote', () => {
	it('splits headings, lists and paragraphs', () => {
		const blocks = parseNote('# Plan\n- Ra7\n- then Kd8\n\nFirst line\nsecond line');
		expect(blocks.map((b) => b.kind)).toEqual(['heading', 'list', 'para']);
		expect(blocks[1].kind === 'list' && blocks[1].items.length).toBe(2);
		expect(blocks[2].kind === 'para' && blocks[2].lines.length).toBe(2);
	});
	it('reads callouts and evaluation signs', () => {
		const [callout, para] = parseNote('> Key idea: trade queens\n> then push\nWhite is ± here');
		expect(callout.kind === 'callout' && callout.lines.length).toBe(2);
		expect(para.kind === 'para' && para.lines[0]).toContainEqual({ kind: 'eval', text: '±' });
	});
	it('gives nothing for an empty note', () => {
		expect(parseNote('  \n\n')).toEqual([]);
	});
});

describe('applyFormat', () => {
	it('wraps the selection', () => {
		expect(applyFormat('a big idea', 2, 5, { wrap: '**' })).toEqual({
			text: 'a **big** idea',
			start: 4,
			end: 7
		});
	});
	it('adds and removes a line prefix', () => {
		const on = applyFormat('one\ntwo', 0, 7, { prefix: '- ' });
		expect(on.text).toBe('- one\n- two');
		expect(applyFormat(on.text, 0, on.text.length, { prefix: '- ' }).text).toBe('one\ntwo');
	});
	it('inserts a mark at the cursor', () => {
		expect(applyFormat('Nf3 is good', 3, 3, { insert: '!' }).text).toBe('Nf3! is good');
	});
});
