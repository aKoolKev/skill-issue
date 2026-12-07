import { describe, expect, it } from 'vitest';
import { CONCEPTS } from './data/library';
import { BOSS_STUDIES, CONCEPT_STUDIES, embedUrl, studyUrl, STUDIES } from './studies';
import { TYPES } from './tactics';

describe('studies', () => {
	it('only names concepts and bosses that exist', () => {
		const ids = new Set(CONCEPTS.map((c) => c.id));
		for (const id of Object.keys(CONCEPT_STUDIES)) expect(ids.has(id), id).toBe(true);
		for (const type of Object.keys(BOSS_STUDIES)) expect(type in TYPES, type).toBe(true);
	});

	it('uses Lichess ids', () => {
		for (const study of Object.values(STUDIES)) {
			expect(study.id).toMatch(/^[A-Za-z0-9]{8}$/);
			expect(study.first).toMatch(/^[A-Za-z0-9]{8}$/);
		}
	});

	it('builds the embed and study links', () => {
		const link = CONCEPT_STUDIES.lucena;
		expect(embedUrl(link, true)).toBe(
			'https://lichess.org/study/embed/pqUSUw8Y/tAcIEIbG?theme=auto&bg=dark'
		);
		expect(studyUrl(CONCEPT_STUDIES.fork)).toBe('https://lichess.org/study/Qj281y1p/uAoBhXY8');
	});
});
