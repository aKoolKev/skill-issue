import { describe, expect, it } from 'vitest';
import { BOARDS, nextRank, PIECE_SETS, rankOf, unlocked, unlocksBetween } from './ranks';

describe('ranks', () => {
	it('gives the rank held at each level', () => {
		expect(rankOf(1).title).toBe('Patzer');
		expect(rankOf(4).title).toBe('Coffeehouse player');
		expect(rankOf(30).title).toBe('Grandmaster');
		expect(rankOf(99).title).toBe('Grandmaster');
		expect(nextRank(4)?.title).toBe('Club player');
		expect(nextRank(30)).toBeNull();
	});

	it('says what a level-up unlocks', () => {
		expect(unlocksBetween(1, 2)).toEqual({ rank: null, boards: [BOARDS[1]], pieces: [] });
		const jump = unlocksBetween(2, 5);
		expect(jump.rank?.title).toBe('Club player');
		expect(jump.boards.map((b) => b.id)).toEqual(['sand', 'blue']);
		expect(jump.pieces.map((p) => p.id)).toEqual(['chessnut', 'celtic']);
		expect(unlocksBetween(16, 17)).toEqual({ rank: null, boards: [], pieces: [] });
	});

	it('starts with the wood board and locks the rest', () => {
		expect(BOARDS.filter((b) => unlocked(b, 1)).map((b) => b.id)).toEqual(['brown']);
		expect(new Set(BOARDS.map((b) => b.id)).size).toBe(BOARDS.length);
		expect(PIECE_SETS.filter((p) => unlocked(p, 1)).map((p) => p.id)).toEqual([
			'cburnett',
			'merida'
		]);
	});

	it('has every piece picture for every set', async () => {
		const { existsSync } = await import('node:fs');
		for (const set of PIECE_SETS) {
			for (const color of ['w', 'b']) {
				for (const piece of 'KQRBNP') {
					expect(
						existsSync(`static/pieces/${set.id}/${color}${piece}.svg`),
						`${set.id} ${color}${piece}`
					).toBe(true);
				}
			}
		}
	});
});
