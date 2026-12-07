import { describe, expect, it } from 'vitest';
import { formatClock, newClock, pause, press, remaining, resume, tick } from './chessClock';

describe('chess clock', () => {
	it('starts the other side on the first tap, then alternates with the increment', () => {
		let c = newClock(3, 2);
		c = press(c, 1, 0); // black taps: white's clock (0) starts
		expect(c.active).toBe(0);
		c = press(c, 1, 1000); // not black's turn: nothing happens
		expect(c.active).toBe(0);
		c = press(c, 0, 5000); // white moves after 5 s
		expect(c.left[0]).toBe(180_000 - 5000 + 2000);
		expect(c.active).toBe(1);
		expect(c.moves).toEqual([1, 0]);
		expect(remaining(c, 1, 8000)).toBe(180_000 - 3000);
	});

	it('pauses and resumes without losing time', () => {
		let c = press(newClock(1, 0), 1, 0);
		c = pause(c, 10_000);
		expect(c.active).toBeNull();
		expect(remaining(c, 0, 99_000)).toBe(50_000);
		expect(press(c, 0, 99_000).moves).toEqual([0, 0]); // taps do nothing while paused
		c = resume(c, 100_000);
		expect(remaining(c, 0, 101_000)).toBe(49_000);
	});

	it('flags a clock that runs out, and stops', () => {
		let c = press(newClock(1, 0), 1, 0);
		c = tick(c, 60_001);
		expect(c.flagged).toBe(0);
		expect(c.left[0]).toBe(0);
		expect(press(c, 0, 61_000).flagged).toBe(0);
	});

	it('formats like a clock', () => {
		expect(formatClock(300_000)).toBe('5:00');
		expect(formatClock(61_200)).toBe('1:02');
		expect(formatClock(3_723_000)).toBe('1:02:03');
		expect(formatClock(9_450)).toBe('9.4');
		expect(formatClock(0)).toBe('0.0');
	});
});
