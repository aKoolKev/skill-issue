import { describe, expect, it } from 'vitest';
import { isPins, mergePins, movePin, pinnedFirst, togglePin } from './pins';

describe('pins', () => {
	it('pins, unpins and moves', () => {
		expect(togglePin(['a'], 'b')).toEqual(['a', 'b']);
		expect(togglePin(['a', 'b'], 'a')).toEqual(['b']);
		expect(movePin(['a', 'b', 'c'], 'c', -1)).toEqual(['a', 'c', 'b']);
		expect(movePin(['a', 'b'], 'a', -1)).toEqual(['a', 'b']);
	});
	it('puts pinned items first, in pin order, and skips pins that are gone', () => {
		const items = ['w', 'x', 'y', 'z'];
		expect(pinnedFirst(items, ['z', 'gone', 'x'], (i) => i)).toEqual({
			pinned: ['z', 'x'],
			rest: ['w', 'y']
		});
	});
	it('checks and merges saved pins', () => {
		expect(isPins({ scopes: { tools: ['a'] }, updated: 1 })).toBe(true);
		expect(isPins({ scopes: { nope: ['a'] }, updated: 1 })).toBe(false);
		expect(isPins({ scopes: { tools: [1] }, updated: 1 })).toBe(false);
		const a = { scopes: { tools: ['a'] }, updated: 1 };
		const b = { scopes: { tools: ['b'] }, updated: 2 };
		expect(mergePins(a, b)).toBe(b);
		expect(mergePins(b, a)).toBe(b);
	});
});
