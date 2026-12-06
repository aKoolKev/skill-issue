// Time controls (chess.com's time_class): bullet blunders are mostly time pressure, and a rapid
// player's openings get skewed by their blitz games, so every page can look at just one.
import type { Game } from './games';

export const TIME_CONTROLS = ['rapid', 'blitz', 'bullet', 'classical', 'daily'] as const;
export type TimeControl = (typeof TIME_CONTROLS)[number] | 'all';

/** Games (or cards) of one time control; 'all' keeps everything */
export const inTimeControl = <T extends { timeClass: string }>(items: T[], tc: TimeControl) =>
	tc === 'all' ? items : items.filter((item) => item.timeClass === tc);

/** Games per time control, for the picker */
export function countByTimeControl(games: Game[]) {
	const counts: Record<string, number> = {};
	for (const game of games) counts[game.timeClass] = (counts[game.timeClass] ?? 0) + 1;
	return counts;
}

/** The time control with the most games (the default), or 'all' with no games yet */
export function mostPlayed(games: Game[]): TimeControl {
	const counts = countByTimeControl(games);
	let best: TimeControl = 'all';
	for (const tc of TIME_CONTROLS) if ((counts[tc] ?? 0) > (counts[best] ?? 0)) best = tc;
	return best;
}

export const isTimeControl = (value: unknown): value is TimeControl =>
	value === 'all' || TIME_CONTROLS.includes(value as (typeof TIME_CONTROLS)[number]);
