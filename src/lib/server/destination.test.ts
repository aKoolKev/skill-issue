import { describe, expect, it } from 'vitest';
import { destination } from './destination';

const to = (redirectTo?: string) => {
	const url = new URL('https://doneable.test/login');
	if (redirectTo !== undefined) url.searchParams.set('redirectTo', redirectTo);
	return destination(url);
};

describe('destination (where to go after signing in)', () => {
	it('goes back to a page on this site, query included', () => {
		expect(to('/app/stats')).toBe('/app/stats');
		expect(to('/invite/abc?x=1')).toBe('/invite/abc?x=1');
	});

	it('defaults to home', () => {
		expect(to()).toBe('/');
		expect(to('')).toBe('/');
	});

	it('refuses other sites', () => {
		for (const bad of [
			'//evil.com',
			'//evil.com/app',
			'/\\evil.com',
			'/\\/evil.com',
			'https://evil.com',
			'evil.com',
			'javascript:alert(1)',
			' /app'
		]) {
			expect(to(bad), bad).toBe('/');
		}
	});

	it('drops a #fragment and normalizes the path', () => {
		expect(to('/library#top')).toBe('/library');
		expect(to('/app/../today')).toBe('/today');
	});
});
