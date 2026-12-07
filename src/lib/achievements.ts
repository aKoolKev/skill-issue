// Achievements: badges for milestones (first card right, 10 in a row, a boss beaten, a week's
// streak...). Earned once, kept with the date; locked ones show how close you are. Counted from
// running totals the player store keeps (Trophies.stats) plus what it already knows (level,
// streak, bosses, learned cards).

export interface Stats {
	/** Cards answered right, ever */
	cardsRight: number;
	/** The longest run of right answers in a row */
	bestCombo: number;
	/** Boss fight rounds won */
	fightsWon: number;
	/** Opening lines played with no mistakes */
	linesClean: number;
	/** Days all three quests were done */
	questClears: number;
}

/** Saved per player: the totals, and when each achievement was earned */
export interface Trophies {
	stats: Stats;
	earned: Record<string, number>;
}

export const NO_TROPHIES: Trophies = {
	stats: { cardsRight: 0, bestCombo: 0, fightsWon: 0, linesClean: 0, questClears: 0 },
	earned: {}
};

/** Everything achievements look at: the totals plus what the store already has */
export interface Progress extends Stats {
	level: number;
	streak: number;
	cardsLearned: number;
	bossesDefeated: number;
	bossesTotal: number;
}

export interface Achievement {
	id: string;
	title: string;
	about: string;
	/** How far along, out of `goal` */
	value: (p: Progress) => number;
	goal: number | ((p: Progress) => number);
}

const at = (key: keyof Progress) => (p: Progress) => p[key];

export const ACHIEVEMENTS: Achievement[] = [
	{
		id: 'first-right',
		title: 'First blood',
		about: 'Get a card right',
		value: at('cardsRight'),
		goal: 1
	},
	{
		id: 'right-50',
		title: 'Fifty fixes',
		about: 'Get 50 cards right',
		value: at('cardsRight'),
		goal: 50
	},
	{
		id: 'right-250',
		title: 'Pattern breaker',
		about: 'Get 250 cards right',
		value: at('cardsRight'),
		goal: 250
	},
	{
		id: 'combo-5',
		title: 'On a roll',
		about: 'Get 5 right in a row',
		value: at('bestCombo'),
		goal: 5
	},
	{
		id: 'combo-10',
		title: 'Unstoppable',
		about: 'Get 10 right in a row',
		value: at('bestCombo'),
		goal: 10
	},
	{
		id: 'learned-10',
		title: 'Lessons learned',
		about: 'Learn 10 cards',
		value: at('cardsLearned'),
		goal: 10
	},
	{
		id: 'fight-1',
		title: 'Into battle',
		about: 'Win a boss fight round',
		value: at('fightsWon'),
		goal: 1
	},
	{
		id: 'boss-1',
		title: 'Boss slayer',
		about: 'Defeat a boss',
		value: at('bossesDefeated'),
		goal: 1
	},
	{
		id: 'boss-all',
		title: 'Clean sweep',
		about: 'Defeat every boss (at least 3)',
		value: at('bossesDefeated'),
		goal: (p) => Math.max(3, p.bossesTotal)
	},
	{
		id: 'line-5',
		title: 'Book worm',
		about: 'Play 5 opening lines with no mistakes',
		value: at('linesClean'),
		goal: 5
	},
	{
		id: 'streak-3',
		title: 'Habit',
		about: 'Practice 3 days in a row',
		value: at('streak'),
		goal: 3
	},
	{
		id: 'streak-7',
		title: 'Week warrior',
		about: 'Practice 7 days in a row',
		value: at('streak'),
		goal: 7
	},
	{
		id: 'streak-30',
		title: 'Iron will',
		about: 'Practice 30 days in a row',
		value: at('streak'),
		goal: 30
	},
	{
		id: 'quests-1',
		title: 'Quester',
		about: 'Do all three daily quests',
		value: at('questClears'),
		goal: 1
	},
	{
		id: 'quests-7',
		title: 'Quest master',
		about: 'Do all three daily quests on 7 days',
		value: at('questClears'),
		goal: 7
	},
	{ id: 'level-5', title: 'Club player', about: 'Reach level 5', value: at('level'), goal: 5 },
	{ id: 'level-12', title: 'Expert', about: 'Reach level 12', value: at('level'), goal: 12 }
];

export const goalOf = (a: Achievement, p: Progress) =>
	typeof a.goal === 'number' ? a.goal : a.goal(p);

/** How far along an achievement is, 0–1 */
export const fraction = (a: Achievement, p: Progress) => Math.min(1, a.value(p) / goalOf(a, p));

/** The achievements reached now that aren't earned yet */
export const newlyEarned = (p: Progress, earned: Record<string, number>) =>
	ACHIEVEMENTS.filter((a) => !earned[a.id] && a.value(p) >= goalOf(a, p));

/** Two copies (this device and the account): the higher totals, and every badge, earliest date */
export function mergeTrophies(
	a: Trophies | undefined,
	b: Trophies | undefined
): Trophies | undefined {
	if (!a || !b) return a ?? b;
	const stats = { ...a.stats };
	for (const key of Object.keys(b.stats) as (keyof Stats)[]) {
		stats[key] = Math.max(stats[key] ?? 0, b.stats[key] ?? 0);
	}
	const earned = { ...b.earned };
	for (const [id, when] of Object.entries(a.earned))
		earned[id] = Math.min(when, earned[id] ?? when);
	return { stats, earned };
}
