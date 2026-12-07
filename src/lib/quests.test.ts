import { describe, expect, it } from 'vitest';
import { makeQuests, mergeQuests, questLabel, track, type QuestDay } from './quests';

const DAY = new Date(2026, 2, 10, 12);
const all = { boss: 'hung-piece' as const, hasCards: true, hasLines: true };

describe('makeQuests', () => {
	it('picks three for the day, the same each time', () => {
		const a = makeQuests(all, 'tester', DAY);
		expect(a.day).toBe('2026-03-10');
		expect(a.quests).toHaveLength(3);
		expect(makeQuests(all, 'tester', DAY)).toEqual(a);
		expect(new Set(a.quests.map((q) => q.kind)).size).toBe(3);
	});

	it('only picks quests the player can do', () => {
		const none = makeQuests({ boss: null, hasCards: false, hasLines: false }, 'x', DAY);
		expect(none.quests.map((q) => q.kind)).toEqual(['session']);
		expect(none.basic).toBe(true);
		const kinds = makeQuests({ boss: null, hasCards: true, hasLines: false }, 'x', DAY).quests.map(
			(q) => q.kind
		);
		expect(kinds.sort()).toEqual(['right', 'session', 'streak']);
	});
});

describe('track', () => {
	const day: QuestDay = {
		day: '2026-03-10',
		cleared: false,
		quests: [
			{ kind: 'boss', type: 'hung-piece', target: 2, progress: 0 },
			{ kind: 'streak', target: 3, progress: 0 },
			{ kind: 'line', target: 1, progress: 0 }
		]
	};

	it('counts the events each quest wants and reports the ones it finishes', () => {
		let state = track(day, { kind: 'right', type: 'allowed-fork' });
		expect(state.day.quests[0].progress).toBe(0);
		state = track(state.day, { kind: 'right', type: 'hung-piece' });
		state = track(state.day, { kind: 'right', type: 'hung-piece' });
		expect(state.finished.map((q) => q.kind)).toEqual(['boss']);
		state = track(state.day, { kind: 'combo', combo: 5 });
		expect(state.day.quests[1].progress).toBe(3);
		expect(state.clear).toBe(false);
		state = track(state.day, { kind: 'line' });
		expect(state.finished.map((q) => q.kind)).toEqual(['line']);
		expect(state.clear).toBe(true);
		expect(track(state.day, { kind: 'line' })).toMatchObject({ finished: [], clear: false });
	});

	it('labels each quest', () => {
		expect(questLabel(day.quests[0])).toBe('Get 2 hung pieces right');
		expect(questLabel(day.quests[2])).toBe('Play an opening line with no mistakes');
	});
});

describe('mergeQuests', () => {
	const base: QuestDay = {
		day: '2026-03-10',
		cleared: false,
		quests: [{ kind: 'right', target: 5, progress: 2 }]
	};
	it('keeps the later day, or the further progress on the same day', () => {
		const later = { ...base, day: '2026-03-11' };
		expect(mergeQuests(base, later)).toBe(later);
		const ahead = { ...base, quests: [{ kind: 'right' as const, target: 5, progress: 4 }] };
		expect(mergeQuests(base, ahead)?.quests[0].progress).toBe(4);
		expect(mergeQuests(undefined, base)).toBe(base);
	});

	it('picks between different sets by progress, then the one made with cards', () => {
		const other: QuestDay = {
			day: base.day,
			cleared: false,
			quests: [{ kind: 'line', target: 1, progress: 0 }]
		};
		expect(mergeQuests(other, base)).toBe(base);
		const fresh = { ...base, quests: [{ kind: 'right' as const, target: 5, progress: 0 }] };
		expect(mergeQuests({ ...other, basic: true }, fresh)).toBe(fresh);
	});
});
