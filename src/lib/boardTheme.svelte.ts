// The board colors and piece set the player picked (unlocks, $lib/ranks.ts), on this device.
// Colors go on <html> as CSS variables; a piece set other than Classic (chessground's own cburnett,
// layout.css) is one small <style> pointing chessground's pieces at /pieces/{set}/. So every board
// (drills, lessons, the library) uses them.
import { boardById, pieceSetById, pieceUrl } from './ranks';
import { readLocal, writeLocal } from './storage';

export const boardTheme = $state({ id: 'brown', pieces: 'cburnett' });

const NAMES = { K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' } as const;

function applyBoard(id: string) {
	const board = boardById(id);
	boardTheme.id = board.id;
	const root = document.documentElement;
	root.dataset.board = board.id;
	root.style.setProperty('--board-light', board.light);
	root.style.setProperty('--board-dark', board.dark);
}

function applyPieces(id: string) {
	const set = pieceSetById(id);
	boardTheme.pieces = set.id;
	document.getElementById('piece-set')?.remove();
	if (set.id === 'cburnett') return;
	const rules = (['w', 'b'] as const).flatMap((color) =>
		Object.entries(NAMES).map(
			([letter, name]) =>
				`.cg-wrap piece.${name}.${color === 'w' ? 'white' : 'black'}{background-image:url('${pieceUrl(set.id, color, letter)}')}`
		)
	);
	const style = document.createElement('style');
	style.id = 'piece-set';
	style.textContent = rules.join('\n');
	document.head.append(style);
}

/** Puts the saved board colors and pieces on the page (the root layout, once in the browser) */
export function loadBoard() {
	applyBoard(readLocal<string>('board', 'brown'));
	applyPieces(readLocal<string>('pieces', 'cburnett'));
}

export function pickBoard(id: string) {
	writeLocal('board', id);
	applyBoard(id);
}

export function pickPieces(id: string) {
	writeLocal('pieces', id);
	applyPieces(id);
}
