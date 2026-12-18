import { describe, expect, it } from 'vitest';
import { evalLabel, evalWords, forWhite, whiteShare } from './evalBar';

describe('eval bar', () => {
	it('turns the score to White’s side', () => {
		expect(forWhite({ cp: 50 }, '8/8/8/8/8/8/8/8 b - - 0 1')).toEqual({ cp: -50 });
		expect(forWhite({ mate: 2 }, '8/8/8/8/8/8/8/8 b - - 0 1')).toEqual({ mate: -2 });
		expect(forWhite({ cp: 50 }, '8/8/8/8/8/8/8/8 w - - 0 1')).toEqual({ cp: 50 });
	});
	it('labels and fills', () => {
		expect(evalLabel({ cp: 130 })).toBe('+1.3');
		expect(evalLabel({ cp: -40 })).toBe('−0.4');
		expect(evalLabel({ cp: 2 })).toBe('0.0');
		expect(evalLabel({ mate: -2 })).toBe('−M2');
		expect(whiteShare({ cp: 0 })).toBe(0.5);
		expect(whiteShare({ mate: 3 })).toBe(1);
		expect(evalWords({ cp: 130 })).toBe('White is better by 1.3 pawns');
	});
});
