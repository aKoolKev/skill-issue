import { describe, expect, it } from 'vitest';
import { PUBLIC_PATHS, metaFor, metaTags } from './seo';
import { CONCEPTS } from './data/library';
import { TOOLS } from './tools';

describe('page meta', () => {
	it('describes every topic and tool', () => {
		expect(metaFor('/library/fork').title).toBe('Fork in chess · Skill Issue');
		expect(metaFor('/library/fork/').description).toMatch(/^One piece attacks two/);
		expect(metaFor('/tools/woodpecker').description).toBe(
			TOOLS.find((t) => t.path === '/tools/woodpecker')!.text
		);
		expect(PUBLIC_PATHS).toHaveLength(CONCEPTS.length + TOOLS.length + 7);
	});

	it('keeps signed-in and unknown pages out of search', () => {
		expect(metaFor('/u/someone/today').noindex).toBe(true);
		expect(metaFor('/profile').noindex).toBe(true);
		expect(PUBLIC_PATHS).not.toContain('/login');
		expect(metaTags(new URL('https://x.test/u/a'))).toContain('noindex');
	});

	it('writes safe tags with a canonical link and the preview image', () => {
		const tags = metaTags(new URL('https://x.test/library/fork?x=1'));
		expect(tags).toContain('<link rel="canonical" href="https://x.test/library/fork" />');
		expect(tags).toContain('content="https://x.test/og-image.png"');
		expect(tags).not.toMatch(/content="[^"]*<[^"]*"/);
	});
});
