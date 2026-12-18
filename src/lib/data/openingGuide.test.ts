import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { OPENINGS } from './openingGuide';
import rows from './openings.json';

const families = new Set((rows as string[][]).map((r) => r[1].split(': ')[0]));

describe('opening guide', () => {
	it.each(OPENINGS)('$name: legal moves, a real drill family', (o) => {
		const chess = new Chess();
		for (const san of o.moves.split(' ')) expect(() => chess.move(san)).not.toThrow();
		if (o.drill) expect(families.has(o.drill)).toBe(true);
	});
	it('has unique ids', () => {
		expect(new Set(OPENINGS.map((o) => o.id)).size).toBe(OPENINGS.length);
	});
});
