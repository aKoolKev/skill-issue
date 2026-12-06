import { describe, expect, it } from 'vitest';
import type { Card } from './analysis';
import { blunderType, countBy, gamePhase } from './tactics';

let n = 0;
const card = (over: Partial<Card>) =>
	({
		id: `t${n++}`,
		color: 'white',
		moveNumber: 20,
		before: 0.8,
		after: 0.2,
		line: [],
		refutation: [],
		...over
	}) as Card;

describe('blunderType', () => {
	it('names mates from the winning chances', () => {
		expect(blunderType(card({ fen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1', after: 0 }))).toBe(
			'allowed-mate'
		);
		expect(blunderType(card({ fen: '4k3/8/8/8/8/8/8/4K3 w - - 0 1', before: 1 }))).toBe(
			'missed-mate'
		);
	});

	it('spots a queen left where a pawn takes it', () => {
		const hung = card({ fen: '4k3/8/8/4p3/8/8/8/3QK3 w - - 0 1', playedUci: 'd1d4' });
		expect(blunderType(hung)).toBe('hung-piece');
	});

	it('spots a knight fork on the king and rook', () => {
		const fork = card({
			fen: '4k3/8/8/8/1n6/8/7P/R3K3 w - - 0 1',
			playedUci: 'h2h3',
			refutation: ['Nc2+']
		});
		expect(blunderType(fork)).toBe('allowed-fork');
	});

	it('falls back to positional', () => {
		const quiet = card({ fen: '4k3/8/8/8/8/8/7P/4K3 w - - 0 1', playedUci: 'h2h3' });
		expect(blunderType(quiet)).toBe('positional');
	});
});

describe('gamePhase', () => {
	const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
	it('splits opening and middlegame by move, and calls light material an endgame', () => {
		expect(gamePhase(card({ fen: START, moveNumber: 8 }))).toBe('opening');
		expect(gamePhase(card({ fen: START, moveNumber: 20 }))).toBe('middlegame');
		expect(gamePhase(card({ fen: '4k3/8/8/8/8/8/8/R3K3 w - - 0 1', moveNumber: 5 }))).toBe(
			'endgame'
		);
	});
});

describe('countBy', () => {
	it('counts, most common first', () => {
		const cards = [card({ moveNumber: 1 }), card({ moveNumber: 2 }), card({ moveNumber: 2 })];
		expect(countBy(cards, (c) => String(c.moveNumber))).toEqual([
			['2', 2],
			['1', 1]
		]);
	});
});
