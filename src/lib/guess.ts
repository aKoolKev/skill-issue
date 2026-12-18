// Guess the move (/tools/guess): play through a real master game from one side, guessing each of
// that side's moves. The game comes from Lichess's masters database (explorer.lichess.ovh, no
// account needed); Stockfish ($lib/engine.ts) gives part marks for a different move that's as
// good. The old "solitaire chess" exercise from magazines and books.
import { Chess } from 'chess.js';
import type { Color } from './games';
import { watchedFetch } from './services';

export interface Opening {
	value: string;
	label: string;
	/** The opening's moves in UCI; the game is found from the position after them */
	moves: string[];
}

export const OPENINGS: Opening[] = [
	{ value: 'any', label: 'Surprise me', moves: [] },
	{ value: 'sicilian', label: 'Sicilian', moves: ['e2e4', 'c7c5'] },
	{ value: 'ruy', label: 'Ruy Lopez', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5'] },
	{ value: 'italian', label: 'Italian', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4'] },
	{ value: 'french', label: 'French', moves: ['e2e4', 'e7e6'] },
	{ value: 'caro', label: 'Caro-Kann', moves: ['e2e4', 'c7c6'] },
	{ value: 'qgd', label: 'Queen’s Gambit', moves: ['d2d4', 'd7d5', 'c2c4', 'e7e6'] },
	{ value: 'slav', label: 'Slav', moves: ['d2d4', 'd7d5', 'c2c4', 'c7c6'] },
	{
		value: 'kid',
		label: 'King’s Indian',
		moves: ['d2d4', 'g8f6', 'c2c4', 'g7g6', 'b1c3', 'f8g7']
	},
	{ value: 'english', label: 'English', moves: ['c2c4'] }
];

/** "Surprise me" is any of the others */
export function openingFor(value: string, random = Math.random): Opening {
	const named = OPENINGS.filter((o) => o.value !== 'any');
	if (value === 'any') return named[Math.floor(random() * named.length)];
	return OPENINGS.find((o) => o.value === value) ?? named[0];
}

/** A game in Lichess's masters database, as its explorer lists it */
export interface TopGame {
	id: string;
	winner: Color | null;
	year?: number;
}

/** A game to guess from: one your side didn't lose (a loss teaches the other side's moves) */
export function pickGame(games: TopGame[], side: Color, random = Math.random): TopGame | null {
	const fit = games.filter((g) => g.winner !== (side === 'white' ? 'black' : 'white'));
	const pool = fit.length ? fit : games;
	return pool.length ? pool[Math.floor(random() * pool.length)] : null;
}

export interface MasterGame {
	white: string;
	black: string;
	whiteElo?: string;
	blackElo?: string;
	event?: string;
	year?: string;
	result: string;
	moves: { uci: string; san: string }[];
}

/** A PGN from the masters database as a game, or null when it doesn't read */
export function readGame(pgn: string): MasterGame | null {
	const chess = new Chess();
	try {
		chess.loadPgn(pgn);
	} catch {
		return null;
	}
	const h = chess.getHeaders();
	const moves = chess.history({ verbose: true }).map((m) => ({
		uci: m.from + m.to + (m.promotion ?? ''),
		san: m.san
	}));
	if (!moves.length) return null;
	return {
		white: h.White ?? 'White',
		black: h.Black ?? 'Black',
		whiteElo: h.WhiteElo,
		blackElo: h.BlackElo,
		event: h.Event,
		year: h.Date?.slice(0, 4),
		result: h.Result ?? '*',
		moves
	};
}

/**
 * The first move you guess: past the opening (and at least move 7), on your side's turn, with
 * at least one of your moves still to come.
 */
export function firstGuess(game: MasterGame, side: Color, openingLength: number) {
	let ply = Math.max(openingLength, 12);
	if ((ply % 2 === 0 ? 'white' : 'black') !== side) ply += 1;
	return ply < game.moves.length ? ply : -1;
}

/** At most this many guesses a game, so one sitting stays short */
export const MAX_GUESSES = 20;

export type Verdict = 'same' | 'as good' | 'playable' | 'miss';
export const POINTS: Record<Verdict, number> = { same: 3, 'as good': 2, playable: 1, miss: 0 };

/**
 * How your move compares with the master's: winning chances (0-1, for the side that moved)
 * after each. Within 3% is as good, within 8% playable.
 */
export function verdict(yours: number, masters: number, same: boolean): Verdict {
	if (same) return 'same';
	const lost = masters - yours;
	if (lost <= 0.03) return 'as good';
	if (lost <= 0.08) return 'playable';
	return 'miss';
}

const EXPLORER = 'https://explorer.lichess.ovh';

async function getJson(url: string, signal?: AbortSignal) {
	const response = await watchedFetch(url, { headers: { Accept: 'application/json' }, signal });
	if (response.status === 429) throw new Error('Lichess is busy: try again in a minute');
	if (!response.ok) throw new Error(`Lichess answered ${response.status}`);
	return response.json();
}

/**
 * A master game from the position after the opening, your side not losing, long enough to
 * guess in: the explorer's top games there (the strongest players'), one picked at random.
 */
export async function findGame(opening: Opening, side: Color, signal?: AbortSignal) {
	const params = new URLSearchParams({ play: opening.moves.join(','), topGames: '15', moves: '0' });
	const body = (await getJson(`${EXPLORER}/masters?${params}`, signal)) as {
		topGames?: TopGame[];
	};
	const games = [...(body.topGames ?? [])];
	// A pick that's too short or doesn't read is dropped and another tried
	while (games.length) {
		const pick = pickGame(games, side);
		if (!pick) break;
		games.splice(games.indexOf(pick), 1);
		const response = await watchedFetch(`${EXPLORER}/masters/pgn/${encodeURIComponent(pick.id)}`, {
			signal
		});
		if (!response.ok) continue;
		const game = readGame(await response.text());
		if (game && firstGuess(game, side, opening.moves.length) >= 0) return game;
	}
	throw new Error('No master game came back for that opening');
}
