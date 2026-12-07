import { describe, expect, it } from 'vitest';
import { Chess } from 'chess.js';
import { movesText, pgnOf, resultOf, statusOf } from './notation';

const START = new Chess().fen();

describe('movesText', () => {
	it('numbers moves from the start', () => {
		expect(movesText(START, ['e4', 'e5', 'Nf3'])).toBe('1. e4 e5 2. Nf3');
	});
	it('starts with "N..." when Black moves first', () => {
		const fen = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 12';
		expect(movesText(fen, ['e5', 'Nf3', 'Nc6'])).toBe('12... e5 13. Nf3 Nc6');
	});
	it('is empty with no moves', () => {
		expect(movesText(START, [])).toBe('');
	});
});

describe('pgnOf', () => {
	it('has the headers, the moves and the result', () => {
		const chess = new Chess();
		for (const m of ['f3', 'e5', 'g4', 'Qh4#']) chess.move(m);
		const pgn = pgnOf(chess, { white: 'Me', black: 'Friend', date: new Date(2026, 11, 7) });
		expect(pgn).toContain('[White "Me"]');
		expect(pgn).toContain('[Date "2026.12.07"]');
		expect(pgn).toContain('[Result "0-1"]');
		expect(pgn).toContain('1. f3 e5 2. g4 Qh4# 0-1');
		// Pastes back in as the same game
		const back = new Chess();
		back.loadPgn(pgn);
		expect(back.fen()).toBe(chess.fen());
	});
	it('keeps a set-up position', () => {
		const fen = '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1';
		const chess = new Chess(fen);
		chess.move('e4');
		const pgn = pgnOf(chess, { white: 'A', black: 'B' });
		expect(pgn).toContain(`[FEN "${fen}"]`);
		const back = new Chess();
		back.loadPgn(pgn);
		expect(back.fen()).toBe(chess.fen());
	});
});

describe('resultOf and statusOf', () => {
	it('reads the game state', () => {
		const chess = new Chess();
		expect(resultOf(chess)).toBe('*');
		expect(statusOf(chess)).toBe('White to move.');
		for (const m of ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#']) chess.move(m);
		expect(resultOf(chess)).toBe('1-0');
		expect(statusOf(chess)).toBe('Checkmate. White wins.');
		expect(resultOf(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'))).toBe('1/2-1/2');
	});
});
