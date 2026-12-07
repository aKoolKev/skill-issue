// Ranks and unlocks: what each level means. A chess title every few levels (Patzer up to
// Grandmaster), and board colors that unlock along the way. Levels come from XP ($lib/xp.ts).

export interface Rank {
	/** The level it starts at */
	level: number;
	title: string;
}

export const RANKS: Rank[] = [
	{ level: 1, title: 'Patzer' },
	{ level: 3, title: 'Coffeehouse player' },
	{ level: 5, title: 'Club player' },
	{ level: 8, title: 'Tournament player' },
	{ level: 12, title: 'Expert' },
	{ level: 16, title: 'Candidate Master' },
	{ level: 20, title: 'FIDE Master' },
	{ level: 25, title: 'International Master' },
	{ level: 30, title: 'Grandmaster' }
];

/** The rank held at a level */
export function rankOf(level: number): Rank {
	let rank = RANKS[0];
	for (const r of RANKS) if (level >= r.level) rank = r;
	return rank;
}

/** The next rank up, or null at the top */
export const nextRank = (level: number) => RANKS.find((r) => r.level > level) ?? null;

/** A board color scheme: its light and dark squares, and the level that unlocks it */
export interface BoardTheme {
	id: string;
	label: string;
	light: string;
	dark: string;
	level: number;
}

// Fixed colors on purpose: they're the board's own, the same whatever the app's theme
export const BOARDS: BoardTheme[] = [
	{ id: 'brown', label: 'Wood', light: '#f0d9b5', dark: '#b58863', level: 1 }, // theme-colors-ignore
	{ id: 'green', label: 'Tournament', light: '#eeeed2', dark: '#769656', level: 2 }, // theme-colors-ignore
	{ id: 'sand', label: 'Sand', light: '#f5ead6', dark: '#c9ae82', level: 3 }, // theme-colors-ignore
	{ id: 'blue', label: 'Ocean', light: '#dee3e6', dark: '#8ca2ad', level: 4 }, // theme-colors-ignore
	{ id: 'purple', label: 'Royal', light: '#e8e0f0', dark: '#9b7fb8', level: 6 }, // theme-colors-ignore
	{ id: 'olive', label: 'Olive', light: '#e9e7cf', dark: '#8f9a5b', level: 7 }, // theme-colors-ignore
	{ id: 'coral', label: 'Coral', light: '#f4e4d7', dark: '#d08770', level: 9 }, // theme-colors-ignore
	{ id: 'rose', label: 'Rose', light: '#f6e3e6', dark: '#c48b96', level: 11 }, // theme-colors-ignore
	{ id: 'ice', label: 'Ice', light: '#f2f7fa', dark: '#9fc3d6', level: 12 }, // theme-colors-ignore
	{ id: 'slate', label: 'Slate', light: '#d9dde3', dark: '#6f7b8c', level: 14 }, // theme-colors-ignore
	{ id: 'midnight', label: 'Midnight', light: '#9aa5b8', dark: '#4b5568', level: 16 }, // theme-colors-ignore
	{ id: 'gold', label: 'Champion', light: '#f7e7b4', dark: '#c49a3a', level: 20 } // theme-colors-ignore
];

export const boardById = (id: string) => BOARDS.find((b) => b.id === id) ?? BOARDS[0];

/** Whether a level has unlocked a board */
export const unlocked = (item: { level: number }, level: number) => level >= item.level;

export interface PieceSet {
	id: string;
	label: string;
	/** Who drew it, and its license (from Lichess's collection: static/pieces/CREDITS.md) */
	author: string;
	license: string;
	level: number;
}

// Piece sets from Lichess's open-source collection, in static/pieces/{id}/ (wK.svg ... bP.svg).
// Only sets whose license lets this GPL app share them.
export const PIECE_SETS: PieceSet[] = [
	{ id: 'cburnett', label: 'Classic', author: 'Colin M.L. Burnett', license: 'GPLv2+', level: 1 },
	{
		id: 'merida',
		label: 'Merida',
		author: 'Armando Hernandez Marroquin',
		license: 'GPLv2+',
		level: 1
	},
	{ id: 'chessnut', label: 'Chessnut', author: 'Alexis Luengas', license: 'Apache 2.0', level: 3 },
	{ id: 'celtic', label: 'Celtic', author: 'Maurizio Monge', license: 'MIT', level: 5 },
	{ id: 'pixel', label: 'Pixel', author: 'therealqtpi', license: 'AGPLv3+', level: 8 },
	{ id: 'spatial', label: 'Spatial', author: 'Maurizio Monge', license: 'MIT', level: 10 },
	{ id: 'papercut', label: 'Papercut', author: 'Nikolay Anzarov', license: 'CC BY 4.0', level: 13 },
	{ id: 'totoy', label: 'Totoy', author: 'Kosal Sen', license: 'CC BY 4.0', level: 15 },
	{ id: 'fantasy', label: 'Fantasy', author: 'Maurizio Monge', license: 'MIT', level: 18 },
	{ id: 'rhosgfx', label: 'Rhos', author: 'RhosGFX', license: 'CC0', level: 22 }
];

export const pieceSetById = (id: string) => PIECE_SETS.find((p) => p.id === id) ?? PIECE_SETS[0];

/** A piece's picture in a set, like pieceUrl('pixel', 'w', 'N') */
export const pieceUrl = (set: string, color: 'w' | 'b', piece: string) =>
	`/pieces/${set}/${color}${piece}.svg`;

/** What going from one level to another unlocks: a new rank, boards and piece sets */
export function unlocksBetween(from: number, to: number) {
	const rank = rankOf(to);
	const fresh = (level: number) => level > from && level <= to;
	return {
		rank: rank.level > from ? rank : null,
		boards: BOARDS.filter((b) => fresh(b.level)),
		pieces: PIECE_SETS.filter((p) => fresh(p.level))
	};
}
