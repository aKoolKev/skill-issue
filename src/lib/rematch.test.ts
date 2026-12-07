import { describe, expect, it } from 'vitest';
import type { Card } from './analysis';
import type { Game } from './games';
import {
	beatPastYou,
	chanceFor,
	isDecided,
	mergeRematches,
	moveText,
	pastPosition,
	rematches,
	strength,
	weekScore
} from './rematch';

const game = (id: string, result: Game['result'], endTime: number, moves: string[] = []): Game => ({
	id,
	endTime,
	timeClass: 'blitz',
	color: 'white',
	result,
	rating: 1200,
	opponent: { username: 'opp', rating: 1250 },
	moves
});
const card = (gameId: string, ply: number, kind?: Card['kind']) =>
	({ id: `${gameId}#${ply}`, gameId, ply, kind }) as Card;

describe('rematches', () => {
	it('offers lost games from their first blunder, newest first', () => {
		const games = [game('a', 'loss', 1), game('b', 'win', 2), game('c', 'loss', 3)];
		const cards = [
			card('a', 20),
			card('a', 12),
			card('b', 8),
			card('c', 30, 'missed-win'),
			card('c', 31)
		];
		const list = rematches(cards, games);
		expect(list.map((r) => [r.game.id, r.card.ply])).toEqual([
			['c', 31],
			['a', 12]
		]);
	});
});

describe('strength', () => {
	it('uses the Elo limit from 1320, a skill level below', () => {
		expect(strength(1500).options).toEqual({ UCI_LimitStrength: true, UCI_Elo: 1500 });
		expect(strength(800).options).toMatchObject({ UCI_LimitStrength: false, 'Skill Level': 1 });
		expect(strength(300).options['Skill Level']).toBe(0);
	});
});

describe('pastPosition', () => {
	const moves = ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'];
	it('plays the real game on to the same point', () => {
		const past = pastPosition(game('a', 'loss', 1, moves), card('a', 2), 2);
		expect(past.moves).toEqual(['Nf3', 'Nc6']);
		expect(past.fen?.startsWith('r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2')).toBe(true);
	});
	it('has no position when the game ended sooner', () => {
		expect(pastPosition(game('a', 'loss', 1, moves), card('a', 2), 10).fen).toBeNull();
	});
});

describe('judging', () => {
	it('turns side-to-move chances into the player’s', () => {
		const fen = 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3';
		expect(chanceFor('white', fen, 0.7)).toBe(0.7);
		expect(chanceFor('black', fen, 0.7)).toBeCloseTo(0.3);
	});
	it('needs a clear margin to beat Past You', () => {
		expect(beatPastYou(0.5, 0.45)).toBe(false);
		expect(beatPastYou(0.6, 0.45)).toBe(true);
		expect(isDecided(0.95)).toBe(true);
		expect(isDecided(0.5)).toBe(false);
	});
});

describe('score', () => {
	const now = Date.UTC(2026, 2, 10);
	const day = 24 * 60 * 60 * 1000;
	const r = (at: number, won: boolean) => ({ gameId: 'g', at, won, mine: 0.5, past: 0.2 });
	it('counts this week only', () => {
		expect(
			weekScore([r(now - day, true), r(now - 2 * day, false), r(now - 9 * day, true)], now)
		).toEqual({
			you: 1,
			past: 1
		});
	});
	it('merges two copies without repeats', () => {
		const a = [r(1, true), r(2, false)];
		const b = [r(2, false), r(3, true)];
		expect(mergeRematches(a, b)?.map((x) => x.at)).toEqual([3, 2, 1]);
	});
});

describe('moveText', () => {
	it('numbers white moves, and a first black move with dots', () => {
		expect(moveText(['Bxa3', 'h3', 'Bxb2', 'Bxb2'], 5)).toBe('3... Bxa3 4. h3 Bxb2 5. Bxb2');
		expect(moveText(['e4', 'e5'], 0)).toBe('1. e4 e5');
	});
});
