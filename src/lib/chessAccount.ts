// Checking a chess account exists before it's linked (home, Profile and sign-up), in the
// browser: chess.com's and Lichess's APIs allow calls from it (CSP connect-src).
import { getProfile, PlayerNotFound } from './chesscom';
import { getUser } from './lichess';
import { SOURCES, type Source } from './source';

/** Null when the player exists, or what to tell the user */
export async function accountProblem(source: Source, username: string): Promise<string | null> {
	try {
		await (source === 'lichess' ? getUser(username) : getProfile(username));
		return null;
	} catch (err) {
		return err instanceof PlayerNotFound
			? `No ${SOURCES[source].label} player called “${username}”. Check the spelling.`
			: `Couldn’t reach ${SOURCES[source].label}. Try again in a moment.`;
	}
}
