// The Stats tab (/u/[username]/stats): what a player's recent games say about them, from the
// games already loaded ($lib/player.svelte.ts: up to 400 games over 6 months, in the picked time
// control). Pure maths here; the page draws it.
import type { Ending, Game, Result } from './games';

export interface Record3 {
	games: number;
	wins: number;
	draws: number;
	losses: number;
	/** Points per game, 0–1; null with no games */
	score: number | null;
}

export function record(games: Game[]): Record3 {
	const wins = games.filter((g) => g.result === 'win').length;
	const draws = games.filter((g) => g.result === 'draw').length;
	const losses = games.length - wins - draws;
	return {
		games: games.length,
		wins,
		draws,
		losses,
		score: games.length ? (wins + draws / 2) / games.length : null
	};
}

const oldestFirst = (games: Game[]) => [...games].sort((a, b) => a.endTime - b.endTime);

/** The time class played most, for the rating chart when "All" is picked */
export function mostPlayed(games: Game[]): string | null {
	const counts: Record<string, number> = {};
	for (const g of games) counts[g.timeClass] = (counts[g.timeClass] ?? 0) + 1;
	return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** Rating after each game of one time class, oldest first */
export function ratingSeries(games: Game[], timeClass: string) {
	return oldestFirst(games.filter((g) => g.timeClass === timeClass && g.rating > 0)).map((g) => ({
		at: new Date(g.endTime),
		rating: g.rating
	}));
}

/** Now, at the start of the period, and the peak */
export function ratingSummary(series: { rating: number }[]) {
	if (!series.length) return null;
	const now = series[series.length - 1].rating;
	const start = series[0].rating;
	return { now, start, change: now - start, peak: Math.max(...series.map((s) => s.rating)) };
}

export const byColor = (games: Game[]) => ({
	white: record(games.filter((g) => g.color === 'white')),
	black: record(games.filter((g) => g.color === 'black'))
});

/** Opponents 100+ points above, within 100, and 100+ below */
export const STRENGTHS = [
	{ id: 'higher', label: 'Higher rated', note: '100+ above you' },
	{ id: 'similar', label: 'Similar', note: 'within 100' },
	{ id: 'lower', label: 'Lower rated', note: '100+ below you' }
] as const;
export function byStrength(games: Game[]) {
	const gap = (g: Game) => g.opponent.rating - g.rating;
	const rated = games.filter((g) => g.rating > 0 && g.opponent.rating > 0);
	return {
		higher: record(rated.filter((g) => gap(g) >= 100)),
		similar: record(rated.filter((g) => Math.abs(gap(g)) < 100)),
		lower: record(rated.filter((g) => gap(g) <= -100))
	};
}

export const ENDING_LABELS: Record<Ending, string> = {
	mate: 'Checkmate',
	resign: 'Resignation',
	time: 'On time',
	abandon: 'Left the game',
	agreed: 'Agreed',
	repetition: 'Repetition',
	stalemate: 'Stalemate',
	material: 'Not enough material',
	fifty: '50-move rule',
	other: 'Other'
};

/** How wins, losses and draws ended, most common first, as counts and shares */
export function endings(games: Game[]) {
	const known = games.filter((g) => g.ending);
	const split = (result: Result) => {
		const these = known.filter((g) => g.result === result);
		const counts: Partial<Record<Ending, number>> = {};
		for (const g of these) counts[g.ending as Ending] = (counts[g.ending as Ending] ?? 0) + 1;
		return (Object.entries(counts) as [Ending, number][])
			.sort((a, b) => b[1] - a[1])
			.map(([ending, count]) => ({ ending, count, share: count / these.length }));
	};
	return { win: split('win'), loss: split('loss'), draw: split('draw'), known: known.length };
}

export const DAY_PARTS = [
	{ id: 'morning', label: 'Morning', hours: '6–12' },
	{ id: 'afternoon', label: 'Afternoon', hours: '12–18' },
	{ id: 'evening', label: 'Evening', hours: '18–24' },
	{ id: 'night', label: 'Night', hours: '0–6' }
] as const;
export type DayPart = (typeof DAY_PARTS)[number]['id'];
const dayPart = (ms: number): DayPart => {
	const h = new Date(ms).getHours();
	return h < 6 ? 'night' : h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening';
};
/** Score by time of day, in this device's time zone */
export function byDayPart(games: Game[]) {
	return DAY_PARTS.map((p) => ({
		...p,
		...record(games.filter((g) => dayPart(g.endTime) === p.id))
	}));
}

/** Games started within this long of the last one ending are part of the same sitting */
const SESSION_GAP = 30 * 60_000;

/** How you do right after a loss in the same sitting, against your usual score: tilt */
export function afterLoss(games: Game[]) {
	const sorted = oldestFirst(games);
	const next = sorted.filter(
		(g, i) =>
			i > 0 && sorted[i - 1].result === 'loss' && g.endTime - sorted[i - 1].endTime < SESSION_GAP
	);
	return record(next);
}

/** The longest runs of wins and of losses, and the run going now */
export function streaks(games: Game[]) {
	let best = 0;
	let worst = 0;
	let run = 0;
	let last: Result | null = null;
	for (const g of oldestFirst(games)) {
		run = g.result === last ? run + 1 : 1;
		last = g.result;
		if (last === 'win') best = Math.max(best, run);
		if (last === 'loss') worst = Math.max(worst, run);
	}
	return { longestWins: best, longestLosses: worst, current: last ? { result: last, run } : null };
}

/** The highest-rated player beaten */
export function bestWin(games: Game[]) {
	return games
		.filter((g) => g.result === 'win' && g.opponent.rating > 0)
		.sort((a, b) => b.opponent.rating - a.opponent.rating)[0];
}

/** Average length in moves (full moves) of wins and of losses */
export function lengths(games: Game[]) {
	const avg = (list: Game[]) =>
		list.length ? Math.round(list.reduce((n, g) => n + g.moves.length, 0) / list.length / 2) : null;
	return {
		win: avg(games.filter((g) => g.result === 'win')),
		loss: avg(games.filter((g) => g.result === 'loss'))
	};
}

/** Plain-words takeaways, the most useful first. Each needs enough games to mean something. */
export function insights(games: Game[]): string[] {
	const out: { weight: number; text: string }[] = [];
	const all = record(games);
	if (!all.score || all.games < 20) return [];
	const pct = (n: number) => `${Math.round(n * 100)}%`;

	const ends = endings(games);
	const onTime = ends.loss.find((e) => e.ending === 'time');
	if (onTime && onTime.count >= 5 && onTime.share >= 0.25) {
		out.push({
			weight: onTime.share,
			text: `${pct(onTime.share)} of your losses are on time. Moving faster in the middlegame would save points.`
		});
	}

	const tilt = afterLoss(games);
	if (tilt.games >= 10 && tilt.score !== null && tilt.score < all.score - 0.08) {
		out.push({
			weight: all.score - tilt.score,
			text: `Right after a loss you score ${pct(tilt.score)}, against ${pct(all.score)} overall. A short break after a loss may help.`
		});
	}

	const colors = byColor(games);
	if (colors.white.games >= 10 && colors.black.games >= 10) {
		const gap = (colors.white.score ?? 0) - (colors.black.score ?? 0);
		if (Math.abs(gap) >= 0.1) {
			const weaker = gap > 0 ? 'Black' : 'White';
			out.push({
				weight: Math.abs(gap),
				text: `You score ${pct(Math.abs(gap))} less with ${weaker}. Your ${weaker} openings are worth a look.`
			});
		}
	}

	const parts = byDayPart(games).filter((p) => p.games >= 10 && p.score !== null);
	if (parts.length >= 2) {
		const worst = parts.reduce((a, b) => ((a.score ?? 1) < (b.score ?? 1) ? a : b));
		if (worst.score !== null && worst.score < all.score - 0.08) {
			out.push({
				weight: all.score - worst.score,
				text: `You score ${pct(worst.score)} in the ${worst.label.toLowerCase()}, your weakest time of day.`
			});
		}
	}

	const strength = byStrength(games);
	if (strength.lower.games >= 10 && strength.lower.score !== null && strength.lower.score < 0.6) {
		out.push({
			weight: 0.6 - strength.lower.score,
			text: `Against lower-rated players you score only ${pct(strength.lower.score)}. Those are points to collect.`
		});
	}

	return out.sort((a, b) => b.weight - a.weight).map((i) => i.text);
}
