import { describe, expect, it } from 'vitest';
import type { Card } from './analysis';
import { bosses, currentBoss } from './bosses';
import { TOP_BOX } from './review';

let n = 0;
// Each kind classified straight from the card: after 0 is an allowed mate, before 1 a missed mate,
// and a quiet move with no tactic is positional
const make = (kind: 'allowed' | 'missed' | 'positional') =>
	({
		id: `b${n++}`,
		color: 'white',
		fen: '4k3/8/8/8/8/8/7P/4K3 w - - 0 1',
		playedUci: 'h2h3',
		before: kind === 'missed' ? 1 : 0.6,
		after: kind === 'allowed' ? 0 : 0.4,
		line: [],
		refutation: [],
		moveNumber: 20
	}) as unknown as Card;
const learned = { box: TOP_BOX - 1, due: 0, seen: 4, right: 4 };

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

	it('makes a boss of each kind, with unlearned cards as health', () => {
		const progress = { [allowed[0].id]: learned };
		expect(bosses(cards, progress)).toEqual([
			{ type: 'positional', total: 4, health: 4, defeated: false },
			{ type: 'allowed-mate', total: 3, health: 2, defeated: false },
			{ type: 'missed-mate', total: 1, health: 1, defeated: false }
		]);
	});

	it('fights the most health first, skipping positional', () => {
		expect(currentBoss(bosses(cards, {}))?.type).toBe('allowed-mate');
	});

	it('is defeated once every card is learned, and heals when new ones arrive', () => {
		const progress = Object.fromEntries(allowed.map((card) => [card.id, learned]));
		const beaten = bosses(cards, progress).find((b) => b.type === 'allowed-mate');
		expect(beaten).toMatchObject({ health: 0, defeated: true });
		expect(currentBoss(bosses(cards, progress))?.type).toBe('missed-mate');
		const healed = bosses([...cards, make('allowed')], progress).find(
			(b) => b.type === 'allowed-mate'
		);
		expect(healed).toMatchObject({ total: 4, health: 1, defeated: false });
	});

	it('has no current boss when only positional ones are left', () => {
		expect(currentBoss(bosses(positional, {}))).toBeNull();
	});
});
