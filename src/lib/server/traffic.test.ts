import { describe, expect, it, vi } from 'vitest';

vi.mock('./db', () => ({ db: {} }));
const { isRoute } = await import('./traffic');

describe('which pages are counted', () => {
	it('takes the app’s route ids', () => {
		expect(isRoute('/')).toBe(true);
		expect(isRoute('/library/[id]')).toBe(true);
		expect(isRoute('/u/[username]/today')).toBe(true);
	});
	it('turns away real paths, made-up pages and anything else', () => {
		expect(isRoute('/library/fork')).toBe(false);
		expect(isRoute('/u/someone/today')).toBe(false);
		expect(isRoute('/wp-admin')).toBe(false);
		expect(isRoute(42)).toBe(false);
	});
});
