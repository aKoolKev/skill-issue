import { describe, expect, it } from 'vitest';
import { parsePlayer, PLAYER_KEY, playerKey } from './source';

describe('player keys', () => {
	it('round-trips both sources', () => {
		expect(playerKey('chesscom', ' Hikaru ')).toBe('hikaru');
		expect(playerKey('lichess', 'DrNykterstein')).toBe('drnykterstein@lichess');
		expect(parsePlayer('drnykterstein@lichess')).toEqual({
			source: 'lichess',
			username: 'drnykterstein'
		});
		expect(parsePlayer('Hikaru')).toEqual({ source: 'chesscom', username: 'hikaru' });
	});

	it('only accepts well-formed keys', () => {
		expect(PLAYER_KEY.test('hikaru')).toBe(true);
		expect(PLAYER_KEY.test('thibault@lichess')).toBe(true);
		expect(PLAYER_KEY.test('a@chess')).toBe(false);
		expect(PLAYER_KEY.test('x')).toBe(false);
	});
});
