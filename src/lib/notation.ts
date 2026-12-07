// Turns a game on the free board (src/routes/tools/board) into text to copy: the move list, PGN
// and FEN. chess.js keeps the game; these only format it.
import { Chess } from 'chess.js';

/** "1-0", "0-1", "1/2-1/2", or "*" while it's still being played */
export function resultOf(chess: Chess): string {
	if (chess.isCheckmate()) return chess.turn() === 'w' ? '0-1' : '1-0';
	if (chess.isDraw() || chess.isStalemate()) return '1/2-1/2';
	return '*';
}

/** What's happening on the board, in a few words */
export function statusOf(chess: Chess): string {
	const side = chess.turn() === 'w' ? 'White' : 'Black';
	if (chess.isCheckmate()) return `Checkmate. ${side === 'White' ? 'Black' : 'White'} wins.`;
	if (chess.isStalemate()) return 'Stalemate. It’s a draw.';
	if (chess.isInsufficientMaterial()) return 'Draw: not enough pieces left to mate.';
	if (chess.isThreefoldRepetition()) return 'Draw by threefold repetition.';
	if (chess.isDraw()) return 'Draw by the 50-move rule.';
	return chess.inCheck() ? `${side} to move, in check.` : `${side} to move.`;
}

/**
 * The moves as numbered text, like "1. e4 e5 2. Nf3". From a position where Black moves first,
 * the first move reads "12... Qxd5", with the move number from the FEN.
 */
export function movesText(startFen: string, sans: string[]): string {
	const [, turn = 'w', , , , full = '1'] = startFen.split(' ');
	let number = Number(full) || 1;
	let white = turn !== 'b';
	const parts: string[] = [];
	sans.forEach((san, i) => {
		if (white) parts.push(`${number}. ${san}`);
		else {
			parts.push(i === 0 ? `${number}... ${san}` : san);
			number += 1;
		}
		white = !white;
	});
	return parts.join(' ');
}

/** "2026.12.07", the PGN date format */
export const pgnDate = (date: Date) =>
	`${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(date.getDate()).padStart(2, '0')}`;

/**
 * The game as PGN with its headers, ready to paste into chess.com, Lichess or any chess program.
 * A game from a set-up position carries SetUp and FEN headers (chess.js adds them).
 */
export function pgnOf(
	chess: Chess,
	{ white, black, date = new Date() }: { white: string; black: string; date?: Date }
): string {
	const copy = new Chess();
	copy.loadPgn(chess.pgn());
	copy.setHeader('Event', 'Skill Issue board');
	copy.setHeader('Site', 'Skill Issue');
	copy.setHeader('Date', pgnDate(date));
	copy.setHeader('White', white);
	copy.setHeader('Black', black);
	copy.setHeader('Result', resultOf(chess));
	return copy.pgn({ maxWidth: 80 });
}
