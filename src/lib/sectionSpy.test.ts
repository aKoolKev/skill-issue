import { describe, expect, it } from 'vitest';
import { activeSection } from './sectionSpy';

const ids = ['account', 'notifications', 'preferences', 'delete-account'];

describe('activeSection', () => {
	it('picks the last section in the band, in page order', () => {
		expect(activeSection(ids, new Set(['preferences', 'notifications']), 'account')).toBe(
			'preferences'
		);
	});

	it('keeps the last pick while nothing is in the band', () => {
		expect(activeSection(ids, new Set(), 'preferences')).toBe('preferences');
	});

	it('falls back to the first section when the last pick is gone', () => {
		expect(activeSection(ids, new Set(), 'owner')).toBe('account');
	});

	it('picks the last section at the bottom of the page', () => {
		expect(activeSection(ids, new Set(['preferences']), 'preferences', true)).toBe(
			'delete-account'
		);
	});

	it('ignores sections it was not given', () => {
		expect(activeSection(ids, new Set(['owner']), 'account')).toBe('account');
	});

	it('has nothing to pick with no sections', () => {
		expect(activeSection([], new Set(), '')).toBe('');
	});
});
