import { describe, expect, it } from 'vitest';
import type { Card } from './analysis';
import { bosses, currentBoss, fightCards, HP_PER_CARD, hitsLeft } from './bosses';
import { grade, TOP_BOX, type Progress } from './review';

let n = 0;
// Each kind classified straight from the card: after 0 is an allowed mate, before 1 a missed mate,
// and a quiet move with no tactic is positional
const make = (kind: 'allowed' | 'missed' | 'positional', endTime = 0) =>
	({
		id: `b${n++}`,
		color: 'white',
		fen: '4k3/8/8/8/8/8/7P/4K3 w - - 0 1',
		playedUci: 'h2h3',
		before: kind === 'missed' ? 1 : 0.6,
		after: kind === 'allowed' ? 0 : 0.4,
		line: [],
		refutation: [],
		moveNumber: 20,
		endTime
	}) as unknown as Card;
const learned = { box: TOP_BOX - 1, due: 0, seen: 4, right: 4 };

describe('hitsLeft', () => {
	it('counts the right answers a card needs, and a miss puts some back', () => {
		const card = make('allowed');
		const progress: Progress = {};
		expect(hitsLeft(card, progress)).toBe(HP_PER_CARD);
		progress[card.id] = grade(undefined, true);
		expect(hitsLeft(card, progress)).toBe(HP_PER_CARD - 1);
		progress[card.id] = grade(progress[card.id], true);
		expect(hitsLeft(card, progress)).toBe(HP_PER_CARD - 2);
		progress[card.id] = grade(progress[card.id], false);
		expect(hitsLeft(card, progress)).toBe(HP_PER_CARD - 1);
		expect(hitsLeft(card, { [card.id]: learned })).toBe(0);
	});
});

describe('bosses', () => {
	const allowed = [make('allowed'), make('allowed'), make('allowed')];
	const missed = [make('missed')];
	const positional = [
		make('positional'),
		make('positional'),
		make('positional'),
		make('positional')
	];
	const cards = [...allowed, ...missed, ...positional];

	it('makes a boss of each kind, with HP from its cards', () => {
		const progress = { [allowed[0].id]: learned };
		expect(bosses(cards, progress)).toEqual([
			{ type: 'positional', total: 4, learned: 0, hp: 20, maxHp: 20, defeated: false },
			{ type: 'allowed-mate', total: 3, learned: 1, hp: 10, maxHp: 15, defeated: false },
			{ type: 'missed-mate', total: 1, learned: 0, hp: 5, maxHp: 5, defeated: false }
		]);
	});

	it('fights the most HP first, skipping positional', () => {
		expect(currentBoss(bosses(cards, {}))?.type).toBe('allowed-mate');
	});

	it('is defeated once every card is learned, and heals when new ones arrive', () => {
		const progress = Object.fromEntries(allowed.map((card) => [card.id, learned]));
		const beaten = bosses(cards, progress).find((b) => b.type === 'allowed-mate');
		expect(beaten).toMatchObject({ hp: 0, learned: 3, defeated: true });
		expect(currentBoss(bosses(cards, progress))?.type).toBe('missed-mate');
		const healed = bosses([...cards, make('allowed')], progress).find(
			(b) => b.type === 'allowed-mate'
		);
		expect(healed).toMatchObject({ total: 4, hp: 5, defeated: false });
	});

	it('has no current boss when only positional ones are left', () => {
		expect(currentBoss(bosses(positional, {}))).toBeNull();
	});
});

describe('fightCards', () => {
	it('takes the type’s unlearned cards, closest to learned first, up to the size', () => {
		const a = make('allowed', 1);
		const b = make('allowed', 2);
		const c = make('allowed', 3);
		const done = make('allowed', 4);
		const progress: Progress = {
			[a.id]: { box: 2, due: 0, seen: 3, right: 3 },
			[done.id]: learned
		};
		const picked = fightCards([a, b, c, done, make('missed')], 'allowed-mate', progress, 2);
		expect(picked.map((card) => card.id)).toEqual([a.id, c.id]);
	});
});
