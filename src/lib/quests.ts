// Daily quests: three small goals a day, picked from what fits the player's games (a boss to
// hit, opening lines to play), the same three all day. Each one done pays XP; all three pay a
// bonus. Progress comes from events the player store sends as you answer.
import { dayKey } from './daily';
import { TYPES, type BlunderType } from './tactics';

export type QuestKind = 'right' | 'boss' | 'streak' | 'line' | 'fight' | 'session';

export interface Quest {
	kind: QuestKind;
	/** For a boss quest: which kind of blunder */
	type?: BlunderType;
	target: number;
	progress: number;
}

export interface QuestDay {
	/** The local day these are for ("2026-03-10") */
	day: string;
	quests: Quest[];
	/** The all-three bonus has been paid */
	cleared: boolean;
	/** Picked before the player had any cards, so without the card quests */
	basic?: boolean;
}

/** XP for each quest done, and for all three */
export const QUEST_XP = 30;
export const CLEAR_XP = 50;

/** Something that happened, as quests count it */
export type QuestEvent =
	| { kind: 'right'; type: BlunderType }
	| { kind: 'combo'; combo: number }
	| { kind: 'line' }
	| { kind: 'fight' }
	| { kind: 'session' };

/** What the player has to work with today, so every quest picked can be done */
export interface QuestContext {
	/** The current boss's type, if there is one */
	boss: BlunderType | null;
	hasCards: boolean;
	hasLines: boolean;
}

/** A quest's line, like "Get 3 hung pieces right" */
export function questLabel(quest: Quest) {
	switch (quest.kind) {
		case 'right':
			return `Get ${quest.target} cards right`;
		case 'boss':
			return `Get ${quest.target} ${quest.type ? TYPES[quest.type].plural : 'boss cards'} right`;
		case 'streak':
			return `Get ${quest.target} right in a row`;
		case 'line':
			return `Play ${quest.target === 1 ? 'an opening line' : `${quest.target} opening lines`} with no mistakes`;
		case 'fight':
			return 'Win a boss fight round';
		case 'session':
			return 'Finish today’s session';
	}
}

export const isDone = (quest: Quest) => quest.progress >= quest.target;

/** Whether any of the day's quests has had progress */
export const started = (day: QuestDay) => day.quests.some((quest) => quest.progress > 0);

const total = (day: QuestDay) => day.quests.reduce((sum, quest) => sum + quest.progress, 0);
const sameSet = (a: QuestDay, b: QuestDay) =>
	a.quests.map((q) => q.kind + q.type).join() === b.quests.map((q) => q.kind + q.type).join();

/** A small seeded random (mulberry32), so a day's pick is the same every time it's made */
function seeded(seed: string) {
	let h = 1779033703;
	for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 3432918353);
	return () => {
		h = (h + 0x6d2b79f5) | 0;
		let t = Math.imul(h ^ (h >>> 15), 1 | h);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** Today's three quests for this player, chosen from the ones they can do */
export function makeQuests(ctx: QuestContext, player: string, now = new Date()): QuestDay {
	const day = dayKey(now);
	const random = seeded(`${player}:${day}`);
	const options: Quest[] = [{ kind: 'session', target: 1, progress: 0 }];
	if (ctx.hasCards) {
		options.push({ kind: 'right', target: 5, progress: 0 });
		options.push({ kind: 'streak', target: 4, progress: 0 });
	}
	if (ctx.boss) {
		options.push({ kind: 'boss', type: ctx.boss, target: 3, progress: 0 });
		options.push({ kind: 'fight', target: 1, progress: 0 });
	}
	if (ctx.hasLines) options.push({ kind: 'line', target: 1, progress: 0 });
	// Shuffle, then take three (fewer only if there aren't three to pick from)
	for (let i = options.length - 1; i > 0; i--) {
		const j = Math.floor(random() * (i + 1));
		[options[i], options[j]] = [options[j], options[i]];
	}
	return { day, quests: options.slice(0, 3), cleared: false, basic: !ctx.hasCards };
}

/** The day's quests after an event, and the quests it just finished */
export function track(day: QuestDay, event: QuestEvent) {
	const finished: Quest[] = [];
	const quests = day.quests.map((quest) => {
		if (isDone(quest)) return quest;
		let progress = quest.progress;
		if (event.kind === 'right' && quest.kind === 'right') progress += 1;
		if (event.kind === 'right' && quest.kind === 'boss' && event.type === quest.type) progress += 1;
		if (event.kind === 'combo' && quest.kind === 'streak')
			progress = Math.max(progress, event.combo);
		if (event.kind === 'line' && quest.kind === 'line') progress += 1;
		if (event.kind === 'fight' && quest.kind === 'fight') progress += 1;
		if (event.kind === 'session' && quest.kind === 'session') progress += 1;
		const next = { ...quest, progress: Math.min(progress, quest.target) };
		if (isDone(next)) finished.push(next);
		return next;
	});
	const clear = !day.cleared && quests.length > 0 && quests.every(isDone);
	return { day: { ...day, quests, cleared: day.cleared || clear }, finished, clear };
}

/** Two copies of a day's quests (this device and the account): the later day; on the same day,
 *  per quest the further progress, or if they picked different quests, the one further along
 *  (then the one made with cards) */
export function mergeQuests(a: QuestDay | undefined, b: QuestDay | undefined) {
	if (!a || !b) return a ?? b;
	if (a.day !== b.day) return a.day > b.day ? a : b;
	if (!sameSet(a, b)) {
		if (total(a) !== total(b)) return total(a) > total(b) ? a : b;
		return a.basic && !b.basic ? b : a;
	}
	return {
		day: a.day,
		quests: a.quests.map((quest, i) => {
			const other = b.quests[i];
			return other && other.kind === quest.kind && other.progress > quest.progress ? other : quest;
		}),
		cleared: a.cleared || b.cleared,
		basic: a.basic && b.basic
	};
}
