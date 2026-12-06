// Where a player's games come from. A player is one key everywhere (the URL, saved data, the
// account copy): the chess.com username as is, or a Lichess username with "@lichess" after it.
// Neither site allows @ in a username, so the two can't clash.
export type Source = 'chesscom' | 'lichess';

export const SOURCES: Record<Source, { label: string; suffix: string }> = {
	chesscom: { label: 'chess.com', suffix: '' },
	lichess: { label: 'Lichess', suffix: '@lichess' }
};

/** Usernames on both sites: letters, numbers, - and _ (chess.com 3–25 long, Lichess 2–30) */
export const USERNAME = /^[A-Za-z0-9_-]{2,30}$/;

/** The key for a player: lowercase, with the source's suffix */
export const playerKey = (source: Source, username: string) =>
	username.trim().toLowerCase() + SOURCES[source].suffix;

/** The source and username in a player key */
export function parsePlayer(key: string): { source: Source; username: string } {
	const lower = key.toLowerCase();
	if (lower.endsWith(SOURCES.lichess.suffix))
		return { source: 'lichess', username: lower.slice(0, -SOURCES.lichess.suffix.length) };
	return { source: 'chesscom', username: lower };
}

/** Whether a player key is well formed (for the server's checks too) */
export const PLAYER_KEY = /^[a-z0-9_-]{2,30}(@lichess)?$/;
