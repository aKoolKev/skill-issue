import { describe, expect, it } from 'vitest';
import { firstGuess, openingFor, pickGame, readGame, verdict, type MasterGame } from './guess';

// Morphy's Opera Game (Paris 1858), checked move by move by chess.js on import
const OPERA = `[Event "Paris"]
[White "Morphy, Paul"]
[Black "Duke Karl / Count Isouard"]
[Date "1858.??.??"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5
10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+
Nxb8 17. Rd8# 1-0`;

describe('readGame', () => {
	it('reads the players, year and every move', () => {
		const game = readGame(OPERA)!;
		expect(game.white).toBe('Morphy, Paul');
		expect(game.year).toBe('1858');
		expect(game.moves).toHaveLength(33);
		expect(game.moves.at(-1)).toEqual({ uci: 'd1d8', san: 'Rd8#' });
	});
	it('turns away a broken PGN', () => {
		expect(readGame('1. e4 e5 2. Ke3 Kxe3')).toBeNull();
	});
});

describe('firstGuess', () => {
	const game = readGame(OPERA) as MasterGame;
	it('starts past the opening on your turn', () => {
		expect(firstGuess(game, 'white', 2)).toBe(12);
		expect(firstGuess(game, 'black', 2)).toBe(13);
		expect(firstGuess(game, 'white', 15)).toBe(16);
	});
	it('says when the game is too short', () => {
		expect(firstGuess({ ...game, moves: game.moves.slice(0, 10) }, 'white', 2)).toBe(-1);
	});
});

describe('choosing a game', () => {
	it('skips games your side lost', () => {
		const games = [
			{ id: 'a', winner: 'black' as const },
			{ id: 'b', winner: null },
			{ id: 'c', winner: 'white' as const }
		];
		expect(pickGame(games, 'white', () => 0)?.id).toBe('b');
		expect(pickGame(games, 'white', () => 0.99)?.id).toBe('c');
		expect(pickGame([], 'white')).toBeNull();
	});
	it('picks a named opening for Surprise me', () => {
		expect(openingFor('any', () => 0).value).not.toBe('any');
		expect(openingFor('french').moves).toEqual(['e2e4', 'e7e6']);
	});
});

describe('verdict', () => {
	it('grades by winning chances lost against the master’s move', () => {
		expect(verdict(0.5, 0.5, true)).toBe('same');
		expect(verdict(0.6, 0.55, false)).toBe('as good');
		expect(verdict(0.53, 0.55, false)).toBe('as good');
		expect(verdict(0.49, 0.55, false)).toBe('playable');
		expect(verdict(0.3, 0.55, false)).toBe('miss');
	});
});
