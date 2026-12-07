// The board colors the player picked (an unlock, $lib/ranks.ts), on this device. Applied to the
// whole page as CSS variables on <html>, so every board (drills, lessons, the library) uses them.
import { boardById } from './ranks';
import { readLocal, writeLocal } from './storage';

export const boardTheme = $state({ id: 'brown' });

function apply(id: string) {
	const board = boardById(id);
	boardTheme.id = board.id;
	const root = document.documentElement;
	root.dataset.board = board.id;
	root.style.setProperty('--board-light', board.light);
	root.style.setProperty('--board-dark', board.dark);
}

/** Puts the saved board colors on the page (the root layout, once in the browser) */
export const loadBoard = () => apply(readLocal<string>('board', 'brown'));

export function pickBoard(id: string) {
	writeLocal('board', id);
	apply(id);
}
