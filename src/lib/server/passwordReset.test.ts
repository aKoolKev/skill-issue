import { describe, expect, it } from 'vitest';
import { resetErrorText } from './passwordReset';

describe('resetErrorText', () => {
	it('explains a wrong or expired code', () => {
		expect(resetErrorText('INVALID_OTP', 400)).toContain('isn’t right');
		expect(resetErrorText('OTP_EXPIRED', 400)).toContain('expired');
	});

	it('says to wait when rate limited', () => {
		expect(resetErrorText(undefined, 429)).toContain('Wait a minute');
	});

	it('never shows an unknown error code', () => {
		expect(resetErrorText('SOMETHING_NEW', 500)).toBe('That didn’t work. Try again in a minute.');
	});
});
