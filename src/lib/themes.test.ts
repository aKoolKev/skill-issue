import { describe, expect, it } from 'vitest';
import { DEFAULT_THEME, THEME_GROUPS, THEMES, themeOrDefault } from './themes';

describe('themes', () => {
	it('puts every theme in a picker group, each group used', () => {
		for (const theme of THEMES) expect(THEME_GROUPS).toContain(theme.group);
		for (const group of THEME_GROUPS) expect(THEMES.some((t) => t.group === group)).toBe(true);
	});
	it('has unique ids and a listed default', () => {
		expect(new Set(THEMES.map((t) => t.id)).size).toBe(THEMES.length);
		expect(themeOrDefault('grandmaster')).toBe(DEFAULT_THEME);
		expect(themeOrDefault('noir')).toBe('noir');
	});
});
